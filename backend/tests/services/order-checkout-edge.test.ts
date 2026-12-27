import 'reflect-metadata';
import Stripe from 'stripe';
import { stripeInstance } from '../../src/config/stripe';
import { getLocalDateString } from '../../src/helpers/branch-timing.helper';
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

describe('OrderService (Holiday Guard, Session Reuse & Concurrency)', () => {
    const createMocks = () => {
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
            findRestaurantById: jest.fn(),
            findRestaurantForCompanyUser: jest.fn(),
        };
        const cartRepository = {
            findCartItemsByRestaurant: jest.fn(),
            deleteCartItemsByRestaurant: jest.fn().mockResolvedValue({ deletedCount: 1 }),
        };
        const addressRepository = {
            findAddressByUserId: jest.fn(),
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
        );

        return {
            service,
            orderRepository,
            orderedItemRepository,
            restaurantRepository,
            cartRepository,
            addressRepository,
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('createOrder rejects checkout when today is marked as a branch holiday', async () => {
        const { service, restaurantRepository } = createMocks();
        restaurantRepository.findRestaurantById.mockResolvedValue({
            _id: 'rest-1',
            isBlocked: false,
            holidays: [{ date: getLocalDateString(), reason: 'Staff Offsite' }],
        });

        await expect(service.createOrder('user-1', { restaurantId: 'rest-1' })).rejects.toThrow(
            /Staff Offsite/i,
        );
    });

    test('createOrder reuses matching open pending session and prevents double charge if already paid', async () => {
        const { service, orderRepository, restaurantRepository, cartRepository, addressRepository } =
            createMocks();

        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'rest-1', isBlocked: false });
        cartRepository.findCartItemsByRestaurant.mockResolvedValue([
            {
                _id: 'cart-1',
                quantity: 1,
                itemId: {
                    _id: 'menu-1',
                    restaurantId: { toString: () => 'rest-1' },
                    name: 'Pizza',
                    price: 250,
                    isGlobal: false,
                    isClosed: false,
                    imageUrl: 'https://cdn.example.com/pizza.png',
                },
            },
        ]);
        addressRepository.findAddressByUserId.mockResolvedValue({ _id: 'addr-1' });

        orderRepository.findLatestPendingOrderByUserAndRestaurant.mockResolvedValueOnce({
            _id: 'order-existing',
            totalAmount: 250,
            stripeSessionId: 'cs_test_open_1',
            items: [{ menuItemId: 'menu-1', name: 'Pizza', menuItemPrice: 250, quantity: 1 }],
        });
        (stripeInstance.checkout.sessions.retrieve as jest.Mock).mockResolvedValueOnce({
            id: 'cs_test_open_1',
            status: 'open',
            payment_status: 'unpaid',
            url: 'https://checkout.stripe.com/pay/cs_test_open_1',
        });

        const reused = await service.createOrder('user-1', {
            restaurantId: 'rest-1',
            frontendOrigin: 'http://localhost:5000',
        });
        expect(reused).toEqual({
            stripePaymentUrl: 'https://checkout.stripe.com/pay/cs_test_open_1',
            orderId: 'order-existing',
            paymentMethod: 'stripe',
            orderType: 'take_home',
        });
        expect(orderRepository.createOrder).not.toHaveBeenCalled();

        orderRepository.findLatestPendingOrderByUserAndRestaurant.mockResolvedValueOnce({
            _id: 'order-paid-1',
            totalAmount: 250,
            stripeSessionId: 'cs_test_already_paid',
            items: [{ menuItemId: 'menu-1', name: 'Pizza', menuItemPrice: 250, quantity: 1 }],
        });
        (stripeInstance.checkout.sessions.retrieve as jest.Mock).mockResolvedValueOnce({
            id: 'cs_test_already_paid',
            status: 'complete',
            payment_status: 'paid',
            amount_total: 25000,
            metadata: { orderId: 'order-paid-1' },
        });
        orderRepository.findOrderById.mockResolvedValueOnce({
            _id: 'order-paid-1',
            userId: 'user-1',
            restaurantId: { _id: 'rest-1' },
            totalAmount: 250,
            status: OrderStatus.PENDING,
            paymentStatus: 'pending',
            items: [{ menuItemId: 'menu-1', name: 'Pizza', menuItemPrice: 250, quantity: 1 }],
        });
        orderRepository.claimOrderForFulfillment.mockResolvedValueOnce({
            _id: 'order-paid-1',
            status: OrderStatus.CONFIRMED,
            paymentStatus: 'paid',
        });

        await expect(service.createOrder('user-1', { restaurantId: 'rest-1' })).rejects.toThrow(
            /already completed/i,
        );
        expect(orderRepository.createOrder).not.toHaveBeenCalled();
    });

    test('confirmOrder handles concurrent claim loss without duplicating ordered items', async () => {
        const { service, orderRepository, orderedItemRepository, cartRepository } = createMocks();
        const mockSession = {
            id: 'cs_test_race_1',
            payment_status: 'paid',
            amount_total: 25000,
            metadata: { orderId: 'order-race-1' },
        } as unknown as Stripe.Checkout.Session;

        (stripeInstance.webhooks.constructEvent as jest.Mock).mockReturnValueOnce({
            type: 'checkout.session.completed',
            data: { object: mockSession },
        });

        orderRepository.findOrderById
            .mockResolvedValueOnce({
                _id: 'order-race-1',
                userId: 'user-1',
                restaurantId: { _id: 'rest-1' },
                totalAmount: 250,
                status: OrderStatus.PENDING,
                paymentStatus: 'pending',
                items: [{ menuItemId: 'menu-1', name: 'Pizza', menuItemPrice: 250, quantity: 1 }],
            })
            .mockResolvedValueOnce({
                _id: 'order-race-1',
                status: OrderStatus.CONFIRMED,
                paymentStatus: 'paid',
            });
        orderRepository.claimOrderForFulfillment.mockResolvedValueOnce(null);

        const result = await service.confirmOrder(OrderStatus.CONFIRMED, Buffer.from('{}'), 'valid_sig');
        expect(result?.status).toBe(OrderStatus.CONFIRMED);
        expect(orderedItemRepository.createOrderedItem).not.toHaveBeenCalled();
        expect(cartRepository.deleteCartItemsByRestaurant).not.toHaveBeenCalled();
    });
});
