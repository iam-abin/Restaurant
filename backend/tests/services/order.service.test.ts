import 'reflect-metadata';
import Stripe from 'stripe';
import * as utils from '../../src/utils';
import { stripeInstance } from '../../src/config/stripe';
import { BadRequestError, ForbiddenError } from '../../src/errors';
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

describe('OrderService (Production Stripe Checkout & Webhook Flow)', () => {
    const createMocks = () => {
        const orderRepository = {
            createOrder: jest.fn(),
            deleteOrderById: jest.fn().mockResolvedValue(undefined),
            findOrderById: jest.fn(),
            findOrderByStripeSessionId: jest.fn(),
            findLatestPendingOrderByUserAndRestaurant: jest.fn().mockResolvedValue(null),
            claimOrderForFulfillment: jest.fn(),
            findRestaurantOrders: jest.fn(),
            countRestaurantOrders: jest.fn(),
            findUserOrders: jest.fn(),
            countUserOrders: jest.fn(),
            updateOrderStatus: jest.fn(),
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

        const service = new OrderService(
            orderRepository as never,
            orderedItemRepository as never,
            restaurantRepository as never,
            cartRepository as never,
            addressRepository as never,
            branchMenuOverrideRepository as never,
        );

        return {
            service,
            orderRepository,
            orderedItemRepository,
            restaurantRepository,
            cartRepository,
            addressRepository,
            branchMenuOverrideRepository,
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();
        expect(utils.executeTransaction).toBeDefined();
    });

    test('createOrder rejects blocked restaurant branches', async () => {
        const { service, restaurantRepository } = createMocks();
        restaurantRepository.findRestaurantById.mockResolvedValue({
            _id: 'rest-1',
            isBlocked: true,
        });

        await expect(service.createOrder('user-1', { restaurantId: 'rest-1' })).rejects.toThrow(
            BadRequestError,
        );
    });

    test('createOrder rejects branch-disabled global menu items', async () => {
        const {
            service,
            restaurantRepository,
            cartRepository,
            addressRepository,
            branchMenuOverrideRepository,
        } = createMocks();

        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'rest-1', isBlocked: false });
        cartRepository.findCartItemsByRestaurant.mockResolvedValue([
            {
                _id: 'cart-1',
                quantity: 1,
                itemId: {
                    _id: 'menu-global-1',
                    name: 'McSpicy Burger',
                    price: 199,
                    isGlobal: true,
                    isClosed: false,
                    imageUrl: 'https://cdn.example.com/burger.png',
                },
            },
        ]);
        addressRepository.findAddressByUserId.mockResolvedValue({ _id: 'addr-1' });
        branchMenuOverrideRepository.findByRestaurantAndMenuIds.mockResolvedValue([
            { menuItemId: 'menu-global-1', isClosed: true },
        ]);

        await expect(service.createOrder('user-1', { restaurantId: 'rest-1' })).rejects.toThrow(
            /McSpicy Burger/i,
        );
    });

    test('createOrder snapshots items, rounds paise integers, sets branch cancel_url, and deletes orphan draft on Stripe failure', async () => {
        const { service, orderRepository, restaurantRepository, cartRepository, addressRepository } =
            createMocks();

        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'rest-1', isBlocked: false });
        cartRepository.findCartItemsByRestaurant.mockResolvedValue([
            {
                _id: 'cart-1',
                quantity: 2,
                itemId: {
                    _id: 'menu-1',
                    name: 'Artisan Pizza',
                    price: 250,
                    salePrice: 199.99,
                    isGlobal: false,
                    isClosed: false,
                    imageUrl: 'https://cdn.example.com/pizza.png',
                },
            },
        ]);
        addressRepository.findAddressByUserId.mockResolvedValue({ _id: 'addr-1' });
        orderRepository.createOrder.mockResolvedValue({
            _id: 'order-123',
            totalAmount: 399.98,
            status: OrderStatus.PENDING,
        });
        (stripeInstance.checkout.sessions.create as jest.Mock).mockResolvedValueOnce({
            id: 'cs_test_abc123456',
            url: 'https://checkout.stripe.com/pay/cs_test_abc123456',
        });

        const result = await service.createOrder('user-1', {
            restaurantId: 'rest-1',
            frontendOrigin: 'http://localhost:5000',
        });

        expect(result).toEqual({
            stripePaymentUrl: 'https://checkout.stripe.com/pay/cs_test_abc123456',
            orderId: 'order-123',
        });

        const sessionArgs = (stripeInstance.checkout.sessions.create as jest.Mock).mock.calls[0][0];
        expect(sessionArgs.line_items[0].price_data.unit_amount).toBe(19999);
        expect(sessionArgs.success_url).toBe(
            'http://localhost:5000/order/success?session_id={CHECKOUT_SESSION_ID}',
        );
        expect(sessionArgs.cancel_url).toBe('http://localhost:5000/cart/rest-1');
        expect(sessionArgs.metadata).toEqual({
            orderId: 'order-123',
            userId: 'user-1',
            restaurantId: 'rest-1',
        });

        // Clean up orphan draft if Stripe throws
        (stripeInstance.checkout.sessions.create as jest.Mock).mockRejectedValueOnce(
            new Error('Stripe down'),
        );
        await expect(service.createOrder('user-1', { restaurantId: 'rest-1' })).rejects.toThrow(
            'Stripe down',
        );
        expect(orderRepository.deleteOrderById).toHaveBeenCalledWith('order-123');
    });

    test('confirmOrder handles bad signature with BadRequestError and fulfills paid orders idempotently without empty-cart bug', async () => {
        const { service, orderRepository, orderedItemRepository, cartRepository } = createMocks();

        (stripeInstance.webhooks.constructEvent as jest.Mock).mockImplementationOnce(() => {
            throw new Error('Bad signature');
        });
        await expect(
            service.confirmOrder(OrderStatus.CONFIRMED, Buffer.from('{}'), 'bad_sig'),
        ).rejects.toThrow(BadRequestError);

        const mockSession = {
            id: 'cs_test_paid_1',
            payment_status: 'paid',
            amount_total: 39998,
            payment_intent: 'pi_123',
            metadata: { orderId: 'order-123' },
        } as unknown as Stripe.Checkout.Session;

        (stripeInstance.webhooks.constructEvent as jest.Mock).mockReturnValue({
            type: 'checkout.session.completed',
            data: { object: mockSession },
        });

        // 1. Pending order -> inserts snapshot items, clears ONLY restaurant cart, marks CONFIRMED + paid
        orderRepository.findOrderById.mockResolvedValueOnce({
            _id: 'order-123',
            userId: 'user-1',
            restaurantId: { _id: 'rest-1' },
            totalAmount: 399.98,
            status: OrderStatus.PENDING,
            paymentStatus: 'pending',
            items: [
                {
                    menuItemId: 'menu-1',
                    name: 'Artisan Pizza',
                    menuItemPrice: 199.99,
                    quantity: 2,
                },
            ],
        });
        orderRepository.updateOrderPaymentDetails.mockResolvedValueOnce({
            _id: 'order-123',
            status: OrderStatus.CONFIRMED,
            paymentStatus: 'paid',
        });
        orderRepository.claimOrderForFulfillment.mockResolvedValueOnce({
            _id: 'order-123',
            status: OrderStatus.CONFIRMED,
            paymentStatus: 'paid',
        });

        const confirmed = await service.confirmOrder(OrderStatus.CONFIRMED, Buffer.from('{}'), 'valid_sig');
        expect(confirmed?.status).toBe(OrderStatus.CONFIRMED);
        expect(orderedItemRepository.createOrderedItem).toHaveBeenCalledWith(
            [
                {
                    userId: 'user-1',
                    orderId: 'order-123',
                    restaurantId: 'rest-1',
                    menuItemId: 'menu-1',
                    menuItemPrice: 199.99,
                    quantity: 2,
                },
            ],
            expect.anything(),
        );
        expect(cartRepository.deleteCartItemsByRestaurant).toHaveBeenCalledWith(
            'user-1',
            'rest-1',
            expect.anything(),
        );

        jest.clearAllMocks();

        // 2. Duplicate webhook delivery -> idempotent no-op
        (stripeInstance.webhooks.constructEvent as jest.Mock).mockReturnValue({
            type: 'checkout.session.completed',
            data: { object: mockSession },
        });
        orderRepository.findOrderById.mockResolvedValueOnce({
            _id: 'order-123',
            userId: 'user-1',
            restaurantId: { _id: 'rest-1' },
            totalAmount: 399.98,
            status: OrderStatus.CONFIRMED,
            paymentStatus: 'paid',
        });

        const duplicateResult = await service.confirmOrder(
            OrderStatus.CONFIRMED,
            Buffer.from('{}'),
            'valid_sig',
        );
        expect(duplicateResult?.status).toBe(OrderStatus.CONFIRMED);
        expect(orderedItemRepository.createOrderedItem).not.toHaveBeenCalled();
        expect(cartRepository.deleteCartItemsByRestaurant).not.toHaveBeenCalled();
    });

    test('confirmOrder marks pending order cancelled on checkout.session.expired', async () => {
        const { service, orderRepository } = createMocks();
        (stripeInstance.webhooks.constructEvent as jest.Mock).mockReturnValue({
            type: 'checkout.session.expired',
            data: { object: { id: 'cs_test_exp', metadata: { orderId: 'order-123' } } },
        });
        orderRepository.findOrderById.mockResolvedValueOnce({
            _id: 'order-123',
            status: OrderStatus.PENDING,
            paymentStatus: 'pending',
        });
        orderRepository.updateOrderPaymentDetails.mockResolvedValueOnce({
            _id: 'order-123',
            status: OrderStatus.CANCELLED,
            paymentStatus: 'expired',
        });

        const result = await service.confirmOrder(OrderStatus.CONFIRMED, Buffer.from('{}'), 'valid_sig');
        expect(result?.status).toBe(OrderStatus.CANCELLED);
        expect(orderRepository.updateOrderPaymentDetails).toHaveBeenCalledWith('order-123', {
            status: OrderStatus.CANCELLED,
            paymentStatus: 'expired',
            stripeSessionId: 'cs_test_exp',
        });
    });

    test('verifyCheckoutSession verifies ownership and confirms paid pending orders', async () => {
        const { service, orderRepository } = createMocks();

        (stripeInstance.checkout.sessions.retrieve as jest.Mock).mockResolvedValue({
            id: 'cs_test_verify_1',
            payment_status: 'paid',
            amount_total: 25000,
            payment_intent: 'pi_verify_1',
            metadata: { orderId: 'order-verify-1' },
        });

        // Wrong user -> ForbiddenError
        orderRepository.findOrderById.mockResolvedValueOnce({
            _id: 'order-verify-1',
            userId: 'other-user',
            totalAmount: 250,
            status: OrderStatus.PENDING,
            paymentStatus: 'pending',
        });
        await expect(service.verifyCheckoutSession('user-1', 'cs_test_verify_1')).rejects.toThrow(
            ForbiddenError,
        );

        // Correct user -> confirms paid order
        orderRepository.findOrderById.mockResolvedValue({
            _id: 'order-verify-1',
            userId: 'user-1',
            restaurantId: { _id: 'rest-1' },
            totalAmount: 250,
            status: OrderStatus.PENDING,
            paymentStatus: 'pending',
            items: [{ menuItemId: 'menu-1', name: 'Pizza', menuItemPrice: 250, quantity: 1 }],
        });
        orderRepository.updateOrderPaymentDetails.mockResolvedValueOnce({
            _id: 'order-verify-1',
            status: OrderStatus.CONFIRMED,
            paymentStatus: 'paid',
        });
        orderRepository.claimOrderForFulfillment.mockResolvedValueOnce({
            _id: 'order-verify-1',
            status: OrderStatus.CONFIRMED,
            paymentStatus: 'paid',
        });

        const verified = await service.verifyCheckoutSession('user-1', 'cs_test_verify_1');
        expect(verified).toEqual({
            verified: true,
            paymentStatus: 'paid',
            orderId: 'order-verify-1',
            status: OrderStatus.CONFIRMED,
            totalAmount: 250,
        });
    });

    test('createOrder reuses matching open pending session and prevents double charge if previous pending session was already paid', async () => {
        const { service, orderRepository, restaurantRepository, cartRepository, addressRepository } =
            createMocks();

        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'rest-1', isBlocked: false });
        cartRepository.findCartItemsByRestaurant.mockResolvedValue([
            {
                _id: 'cart-1',
                quantity: 1,
                itemId: {
                    _id: 'menu-1',
                    name: 'Pizza',
                    price: 250,
                    isGlobal: false,
                    isClosed: false,
                    imageUrl: 'https://cdn.example.com/pizza.png',
                },
            },
        ]);
        addressRepository.findAddressByUserId.mockResolvedValue({ _id: 'addr-1' });

        // 1. Existing open session with matching snapshot -> reuse without creating a new order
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
        });
        expect(orderRepository.createOrder).not.toHaveBeenCalled();

        // 2. Existing pending session already paid -> fulfill and reject duplicate checkout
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
