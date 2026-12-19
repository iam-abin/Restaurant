import 'reflect-metadata';
import Redis from 'ioredis';
import Stripe from 'stripe';
import { stripeInstance } from '../../src/config/stripe';
import { ConflictError } from '../../src/errors';
import { withCheckoutLock } from '../../src/helpers/checkout-lock.helper';
import { OrderService } from '../../src/services/order.service';
import { OrderStatus } from '../../src/types';

jest.mock('../../src/config/stripe', () => ({
    stripeInstance: {
        checkout: {
            sessions: {
                create: jest.fn(),
                retrieve: jest.fn(),
                expire: jest.fn().mockResolvedValue({}),
            },
        },
        webhooks: {
            constructEvent: jest.fn(),
        },
    },
}));

jest.mock('../../src/config/app-config', () => ({
    appConfig: {
        NODE_ENVIRONMENT: 'test',
        FRONTEND_URLS: ['http://localhost:5000'],
        PAYMENT_SUCCESS_URL: 'http://localhost:5000/order/success?session_id={CHECKOUT_SESSION_ID}',
        PAYMENT_CANCEL_URL: 'http://localhost:5000/cart',
        STRIPE_WEBHOOK_ENDPOINT_SECRET: 'whsec_test_secret',
    },
}));

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        executeTransaction: jest.fn(async (cb: (session: unknown) => Promise<unknown>) =>
            cb({ id: 'mock-session' }),
        ),
    };
});

describe('Payment Idempotency (Checkout Lock, Concurrent Orders & Webhook Event Dedup)', () => {
    const createServiceDeps = () => {
        const orderRepository = {
            createOrder: jest.fn(),
            deleteOrderById: jest.fn().mockResolvedValue(undefined),
            findOrderById: jest.fn(),
            findOrderByStripeSessionId: jest.fn(),
            findLatestPendingOrderByUserAndRestaurant: jest.fn().mockResolvedValue(null),
            claimOrderForFulfillment: jest.fn(),
            updateOrderPaymentDetails: jest.fn(),
        };
        const orderedItemRepository = {
            createOrderedItem: jest.fn().mockResolvedValue([]),
            existsByOrderId: jest.fn().mockResolvedValue(false),
        };
        const restaurantRepository = {
            findRestaurantById: jest.fn().mockResolvedValue({ _id: 'rest-1', isBlocked: false }),
            findRestaurantForCompanyUser: jest.fn(),
        };
        const cartRepository = {
            findCartItemsByRestaurant: jest.fn(),
            deleteCartItemsByRestaurant: jest.fn().mockResolvedValue({ deletedCount: 1 }),
        };
        const addressRepository = {
            findAddressByUserId: jest.fn().mockResolvedValue({ _id: 'addr-1' }),
        };
        const branchMenuOverrideRepository = {
            findByRestaurantAndMenuIds: jest.fn().mockResolvedValue([]),
        };
        const platformTimingRepository = {
            getDefaultTiming: jest.fn().mockResolvedValue(null),
        };
        const featureSettingsService = {
            getEffectiveBranchFeaturesForCustomer: jest.fn().mockResolvedValue({
                effectiveFeatures: {
                    checkoutEnabled: true,
                    cartEnabled: true,
                    paymentMethods: { stripe: true, cod: true },
                    ratingsEnabled: true,
                },
            }),
        };
        const userRepository = {
            findUserById: jest.fn().mockResolvedValue({
                _id: 'user-1',
                name: 'Abin Varghese',
                email: 'abin@example.com',
            }),
        };
        const webhookEventRepository = {
            claimEvent: jest.fn(),
            markProcessed: jest.fn().mockResolvedValue(undefined),
            releaseClaim: jest.fn().mockResolvedValue(undefined),
        };

        const service = new OrderService(
            orderRepository as never,
            orderedItemRepository as never,
            restaurantRepository as never,
            cartRepository as never,
            addressRepository as never,
            branchMenuOverrideRepository as never,
            platformTimingRepository as never,
            featureSettingsService as never,
            userRepository as never,
            undefined,
            webhookEventRepository as never,
        );

        return {
            service,
            orderRepository,
            orderedItemRepository,
            cartRepository,
            webhookEventRepository,
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('serializes concurrent Stripe createOrder calls so the second call reuses the first session', async () => {
        const { service, orderRepository, cartRepository } = createServiceDeps();

        const sampleCart = [
            {
                _id: 'cart-1',
                quantity: 1,
                itemId: {
                    _id: 'menu-1',
                    name: 'Pasta',
                    price: 300,
                    isGlobal: false,
                    isClosed: false,
                },
            },
        ];
        cartRepository.findCartItemsByRestaurant.mockResolvedValue(sampleCart);

        let pendingOrderInDb: Record<string, unknown> | null = null;
        orderRepository.findLatestPendingOrderByUserAndRestaurant.mockImplementation(
            async () => pendingOrderInDb,
        );
        orderRepository.createOrder.mockImplementation(async (data) => {
            pendingOrderInDb = {
                _id: 'order-concurrent-1',
                totalAmount: data.totalAmount,
                orderType: data.orderType,
                items: data.items,
                stripeSessionId: undefined,
            };
            return pendingOrderInDb;
        });
        (stripeInstance.checkout.sessions.create as jest.Mock).mockImplementation(async () => {
            await new Promise((r) => setTimeout(r, 30));
            return {
                id: 'cs_test_concurrent_1',
                url: 'https://checkout.stripe.com/pay/cs_test_concurrent_1',
            };
        });
        orderRepository.updateOrderPaymentDetails.mockImplementation(async (_id, update) => {
            if (pendingOrderInDb) {
                pendingOrderInDb.stripeSessionId = update.stripeSessionId;
            }
            return pendingOrderInDb;
        });
        (stripeInstance.checkout.sessions.retrieve as jest.Mock).mockResolvedValue({
            id: 'cs_test_concurrent_1',
            status: 'open',
            payment_status: 'unpaid',
            url: 'https://checkout.stripe.com/pay/cs_test_concurrent_1',
        });

        const [res1, res2] = await Promise.all([
            service.createOrder('user-1', {
                restaurantId: 'rest-1',
                frontendOrigin: 'http://localhost:5000',
            }),
            service.createOrder('user-1', {
                restaurantId: 'rest-1',
                frontendOrigin: 'http://localhost:5000',
            }),
        ]);

        expect(res1.orderId).toBe('order-concurrent-1');
        expect(res2.orderId).toBe('order-concurrent-1');
        expect(res1.stripePaymentUrl).toBe('https://checkout.stripe.com/pay/cs_test_concurrent_1');
        expect(res2.stripePaymentUrl).toBe('https://checkout.stripe.com/pay/cs_test_concurrent_1');
        expect(orderRepository.createOrder).toHaveBeenCalledTimes(1);
        expect(stripeInstance.checkout.sessions.create).toHaveBeenCalledTimes(1);
    });

    test('serializes concurrent COD createOrder calls so the second call rejects after cart is cleared', async () => {
        const { service, orderRepository, cartRepository } = createServiceDeps();

        let cartItems = [
            {
                _id: 'cart-1',
                quantity: 1,
                itemId: {
                    _id: 'menu-1',
                    name: 'Biryani',
                    price: 250,
                    isGlobal: false,
                    isClosed: false,
                },
            },
        ];
        cartRepository.findCartItemsByRestaurant.mockImplementation(async () => cartItems);
        orderRepository.createOrder.mockImplementation(async () => {
            await new Promise((r) => setTimeout(r, 25));
            return { _id: 'cod-order-1', totalAmount: 250, status: OrderStatus.CONFIRMED };
        });
        cartRepository.deleteCartItemsByRestaurant.mockImplementation(async () => {
            cartItems = [];
            return { deletedCount: 1 };
        });

        const results = await Promise.allSettled([
            service.createOrder('user-1', { restaurantId: 'rest-1', paymentMethod: 'cod' }),
            service.createOrder('user-1', { restaurantId: 'rest-1', paymentMethod: 'cod' }),
        ]);

        const fulfilled = results.filter((r) => r.status === 'fulfilled');
        const rejected = results.filter((r) => r.status === 'rejected');
        expect(fulfilled).toHaveLength(1);
        expect(rejected).toHaveLength(1);
        expect(orderRepository.createOrder).toHaveBeenCalledTimes(1);
    });

    test('expires Stripe session if saving stripeSessionId fails after session creation', async () => {
        const { service, orderRepository, cartRepository } = createServiceDeps();
        cartRepository.findCartItemsByRestaurant.mockResolvedValue([
            {
                _id: 'cart-1',
                quantity: 1,
                itemId: { _id: 'menu-1', name: 'Dosa', price: 120, isGlobal: false, isClosed: false },
            },
        ]);
        orderRepository.createOrder.mockResolvedValue({ _id: 'ord-fail-save', totalAmount: 120 });
        (stripeInstance.checkout.sessions.create as jest.Mock).mockResolvedValueOnce({
            id: 'cs_test_orphan_expire',
            url: 'https://checkout.stripe.com/pay/cs_test_orphan_expire',
        });
        orderRepository.updateOrderPaymentDetails.mockRejectedValueOnce(new Error('DB write failed'));

        await expect(
            service.createOrder('user-1', {
                restaurantId: 'rest-1',
                frontendOrigin: 'http://localhost:5000',
            }),
        ).rejects.toThrow('DB write failed');

        expect(stripeInstance.checkout.sessions.expire).toHaveBeenCalledWith('cs_test_orphan_expire');
        expect(orderRepository.deleteOrderById).toHaveBeenCalledWith('ord-fail-save');
    });

    test('confirmOrder deduplicates Stripe webhook event.id and releases claim on error', async () => {
        const { service, orderRepository, webhookEventRepository } = createServiceDeps();
        const mockSession = {
            id: 'cs_test_evt_1',
            payment_status: 'paid',
            amount_total: 25000,
            metadata: { orderId: 'order-evt-1' },
        } as unknown as Stripe.Checkout.Session;

        (stripeInstance.webhooks.constructEvent as jest.Mock).mockReturnValue({
            id: 'evt_test_123',
            type: 'checkout.session.completed',
            data: { object: mockSession },
        });

        // 1. Transient error releases webhook event claim
        webhookEventRepository.claimEvent.mockResolvedValueOnce({ claimed: true });
        orderRepository.findOrderById.mockRejectedValueOnce(new Error('Temporary DB glitch'));

        await expect(service.confirmOrder(OrderStatus.CONFIRMED, Buffer.from('{}'), 'sig')).rejects.toThrow(
            'Temporary DB glitch',
        );
        expect(webhookEventRepository.releaseClaim).toHaveBeenCalledWith('evt_test_123');
        expect(webhookEventRepository.markProcessed).not.toHaveBeenCalled();

        // 2. Retry succeeds and marks event processed
        webhookEventRepository.claimEvent.mockResolvedValueOnce({ claimed: true });
        orderRepository.findOrderById.mockResolvedValueOnce({
            _id: 'order-evt-1',
            userId: 'user-1',
            restaurantId: { _id: 'rest-1' },
            totalAmount: 250,
            status: OrderStatus.PENDING,
            paymentStatus: 'pending',
            items: [{ menuItemId: 'menu-1', name: 'Pizza', menuItemPrice: 250, quantity: 1 }],
        });
        orderRepository.claimOrderForFulfillment.mockResolvedValueOnce({
            _id: 'order-evt-1',
            status: OrderStatus.CONFIRMED,
            paymentStatus: 'paid',
        });

        const processedOrder = await service.confirmOrder(OrderStatus.CONFIRMED, Buffer.from('{}'), 'sig');
        expect(processedOrder?.status).toBe(OrderStatus.CONFIRMED);
        expect(webhookEventRepository.markProcessed).toHaveBeenCalledWith('evt_test_123', 'order-evt-1');

        // 3. Duplicate delivery short-circuits without re-claiming order
        webhookEventRepository.claimEvent.mockResolvedValueOnce({
            claimed: false,
            existingStatus: 'processed',
            orderId: 'order-evt-1',
        });
        orderRepository.findOrderById.mockResolvedValueOnce({
            _id: 'order-evt-1',
            status: OrderStatus.CONFIRMED,
            paymentStatus: 'paid',
        });

        const duplicateResult = await service.confirmOrder(OrderStatus.CONFIRMED, Buffer.from('{}'), 'sig');
        expect(duplicateResult?.status).toBe(OrderStatus.CONFIRMED);
        expect(orderRepository.claimOrderForFulfillment).toHaveBeenCalledTimes(1);
    });

    test('withCheckoutLock acquires and releases Redis distributed lock and throws ConflictError on timeout', async () => {
        const mockRedis = {
            status: 'ready',
            set: jest.fn().mockResolvedValue('OK'),
            eval: jest.fn().mockResolvedValue(1),
        } as unknown as jest.Mocked<Redis>;

        const val = await withCheckoutLock('u1:r1', async () => 'done', { client: mockRedis });
        expect(val).toBe('done');
        expect(mockRedis.set).toHaveBeenCalledWith(
            'lock:checkout:u1:r1',
            expect.any(String),
            'PX',
            15000,
            'NX',
        );
        expect(mockRedis.eval).toHaveBeenCalledTimes(1);

        const busyRedis = {
            status: 'ready',
            set: jest.fn().mockResolvedValue(null),
            eval: jest.fn(),
        } as unknown as jest.Mocked<Redis>;

        await expect(
            withCheckoutLock('u1:r1', async () => 'never', { client: busyRedis, waitTimeoutMs: 60 }),
        ).rejects.toThrow(ConflictError);
    });
});
