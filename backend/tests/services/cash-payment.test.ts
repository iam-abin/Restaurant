import {
    collectCashPaymentForOrder,
    createCashOrderForBranch,
    findPendingCashOrdersForBranch,
} from '../../src/helpers/cash-payment.helper';
import { enqueueOrderReceiptEmail } from '../../src/queues';
import { OrderStatus } from '../../src/types';

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        executeTransaction: jest.fn(async (cb: (session: unknown) => Promise<unknown>) =>
            cb({ id: 'mock-session' }),
        ),
    };
});

jest.mock('../../src/queues', () => ({
    enqueueOrderReceiptEmail: jest.fn().mockResolvedValue(undefined),
}));

const createOrderRepoMock = () => ({
    createOrder: jest.fn(),
    findOrderById: jest.fn(),
    findPendingCashOrdersForUsers: jest.fn(),
    claimCashOrderPayment: jest.fn(),
});

const createRestaurantRepoMock = () => ({
    findRestaurantById: jest.fn(),
    findRestaurantForCompanyUser: jest.fn().mockResolvedValue(null),
});

const createUserRepoMock = () => ({
    findUserById: jest.fn(),
    findCustomersByContact: jest.fn().mockResolvedValue([]),
});

describe('cash-payment helpers', () => {
    const restaurantId = '507f1f77bcf86cd799439011';
    const actorId = '507f1f77bcf86cd799439022';
    const otherActorId = '507f1f77bcf86cd799439099';
    const userId = '507f1f77bcf86cd799439033';
    const orderId = '507f1f77bcf86cd799439044';

    const restaurantDoc = {
        _id: { toString: () => restaurantId },
        ownerId: { toString: () => actorId },
        name: 'Downtown Branch',
    };

    const customerDoc = {
        _id: { toString: () => userId },
        name: 'Asha',
        email: 'asha@example.com',
        phone: 919876543210,
    };

    test('findPendingCashOrdersForBranch enforces branch ownership and formats matching unpaid cash orders', async () => {
        const orderRepository = createOrderRepoMock();
        const restaurantRepository = createRestaurantRepoMock();
        const userRepository = createUserRepoMock();

        restaurantRepository.findRestaurantById.mockResolvedValue(restaurantDoc);

        await expect(
            findPendingCashOrdersForBranch({
                restaurantId,
                contact: 'asha@example.com',
                actorId: otherActorId,
                restaurantRepository: restaurantRepository as never,
                userRepository: userRepository as never,
                orderRepository: orderRepository as never,
            }),
        ).rejects.toThrow('another branch');

        userRepository.findCustomersByContact.mockResolvedValueOnce([]);
        const emptyResult = await findPendingCashOrdersForBranch({
            restaurantId,
            contact: 'missing@example.com',
            actorId,
            restaurantRepository: restaurantRepository as never,
            userRepository: userRepository as never,
            orderRepository: orderRepository as never,
        });
        expect(emptyResult).toEqual([]);

        userRepository.findCustomersByContact.mockResolvedValueOnce([customerDoc]);
        orderRepository.findPendingCashOrdersForUsers.mockResolvedValueOnce([
            {
                _id: { toString: () => orderId },
                orderType: 'dine_in',
                totalAmount: 420,
                status: OrderStatus.PREPARING,
                paymentMethod: 'cod',
                paymentStatus: 'pending',
                createdAt: new Date('2026-12-17T10:00:00.000Z'),
                items: [{ menuId: 'm1', quantity: 2, price: 210 }],
                userId: customerDoc,
            },
        ]);

        const orders = await findPendingCashOrdersForBranch({
            restaurantId,
            contact: '9876543210',
            actorId,
            restaurantRepository: restaurantRepository as never,
            userRepository: userRepository as never,
            orderRepository: orderRepository as never,
        });

        expect(orders).toHaveLength(1);
        expect(orders[0]).toMatchObject({
            _id: orderId,
            orderType: 'dine_in',
            totalAmount: 420,
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            customer: {
                name: 'Asha',
                email: 'asha@example.com',
                phone: '919876543210',
            },
        });
    });

    test('collectCashPaymentForOrder validates status, payment method, and customer email/phone before claiming payment', async () => {
        const orderRepository = createOrderRepoMock();
        const restaurantRepository = createRestaurantRepoMock();
        const userRepository = createUserRepoMock();

        restaurantRepository.findRestaurantById.mockResolvedValue(restaurantDoc);
        userRepository.findUserById.mockResolvedValue(customerDoc);

        const baseOrder = {
            _id: { toString: () => orderId },
            restaurantId: { toString: () => restaurantId },
            userId: { toString: () => userId },
            status: OrderStatus.PREPARING,
            paymentMethod: 'cod',
            paymentStatus: 'pending',
        };

        orderRepository.findOrderById.mockResolvedValueOnce({ ...baseOrder, paymentMethod: 'stripe' });
        await expect(
            collectCashPaymentForOrder({
                orderId,
                customerContact: 'asha@example.com',
                actorId,
                orderRepository: orderRepository as never,
                restaurantRepository: restaurantRepository as never,
                userRepository: userRepository as never,
            }),
        ).rejects.toThrow('Only cash payment orders');

        orderRepository.findOrderById.mockResolvedValueOnce({ ...baseOrder, paymentStatus: 'paid' });
        await expect(
            collectCashPaymentForOrder({
                orderId,
                customerContact: 'asha@example.com',
                actorId,
                orderRepository: orderRepository as never,
                restaurantRepository: restaurantRepository as never,
                userRepository: userRepository as never,
            }),
        ).rejects.toThrow('already been collected');

        orderRepository.findOrderById.mockResolvedValueOnce({ ...baseOrder, status: OrderStatus.CANCELLED });
        await expect(
            collectCashPaymentForOrder({
                orderId,
                customerContact: 'asha@example.com',
                actorId,
                orderRepository: orderRepository as never,
                restaurantRepository: restaurantRepository as never,
                userRepository: userRepository as never,
            }),
        ).rejects.toThrow('inactive or cancelled');

        orderRepository.findOrderById.mockResolvedValueOnce(baseOrder);
        await expect(
            collectCashPaymentForOrder({
                orderId,
                customerContact: 'other@example.com',
                actorId,
                orderRepository: orderRepository as never,
                restaurantRepository: restaurantRepository as never,
                userRepository: userRepository as never,
            }),
        ).rejects.toThrow('does not match');

        orderRepository.findOrderById.mockResolvedValueOnce(baseOrder);
        await expect(
            collectCashPaymentForOrder({
                orderId,
                customerContact: '9999999999',
                actorId,
                orderRepository: orderRepository as never,
                restaurantRepository: restaurantRepository as never,
                userRepository: userRepository as never,
            }),
        ).rejects.toThrow('does not match');

        orderRepository.findOrderById.mockResolvedValueOnce(baseOrder);
        orderRepository.claimCashOrderPayment.mockResolvedValueOnce(null);
        await expect(
            collectCashPaymentForOrder({
                orderId,
                customerContact: 'ASHA@EXAMPLE.COM',
                actorId,
                orderRepository: orderRepository as never,
                restaurantRepository: restaurantRepository as never,
                userRepository: userRepository as never,
            }),
        ).rejects.toThrow('already been recorded');

        const updatedDoc = { ...baseOrder, paymentStatus: 'paid', cashPayerContact: '9876543210' };
        orderRepository.findOrderById.mockResolvedValueOnce(baseOrder);
        orderRepository.claimCashOrderPayment.mockResolvedValueOnce(updatedDoc);

        const result = await collectCashPaymentForOrder({
            orderId,
            customerContact: '9876543210',
            actorId,
            orderRepository: orderRepository as never,
            restaurantRepository: restaurantRepository as never,
            userRepository: userRepository as never,
        });

        expect(result).toBe(updatedDoc);
        expect(orderRepository.claimCashOrderPayment).toHaveBeenLastCalledWith(
            orderId,
            expect.objectContaining({
                paymentStatus: 'paid',
                cashCollectedBy: actorId,
                cashPayerContact: '9876543210',
            }),
        );
    });

    test('createCashOrderForBranch validates menu items, computes DB total, saves customerDetails, and queues receipt email', async () => {
        const orderRepository = createOrderRepoMock();
        const orderedItemRepository = { createOrderedItem: jest.fn().mockResolvedValue([]) };
        const restaurantRepository = createRestaurantRepoMock();
        const userRepository = {
            ...createUserRepoMock(),
            findUserByEmail: jest.fn().mockResolvedValue(null),
        };
        const branchMenuOverrideRepository = {
            findByRestaurantAndMenuIds: jest.fn().mockResolvedValue([]),
        };
        const menuItemId = '507f1f77bcf86cd799439055';
        const menuRepository = {
            findMenuItemById: jest.fn().mockResolvedValue({
                _id: { toString: () => menuItemId },
                name: 'Paneer Pizza',
                price: 300,
                salePrice: 250,
                isGlobal: true,
                isClosed: false,
                imageUrl: 'https://img.example.com/pizza.jpg',
            }),
        };

        restaurantRepository.findRestaurantById.mockResolvedValue(restaurantDoc);
        orderRepository.createOrder.mockResolvedValue({
            _id: { toString: () => orderId },
            status: OrderStatus.CONFIRMED,
            createdAt: new Date('2026-12-17T12:00:00.000Z'),
        });

        await expect(
            createCashOrderForBranch({
                restaurantId,
                actorId: otherActorId,
                customerName: 'Walk-in Guest',
                customerEmail: 'guest@example.com',
                items: [{ menuItemId, quantity: 1 }],
                restaurantRepository: restaurantRepository as never,
                menuRepository: menuRepository as never,
                branchMenuOverrideRepository: branchMenuOverrideRepository as never,
                orderRepository: orderRepository as never,
                orderedItemRepository: orderedItemRepository as never,
                userRepository: userRepository as never,
            }),
        ).rejects.toThrow('another branch');

        const created = await createCashOrderForBranch({
            restaurantId,
            actorId,
            customerName: 'Walk-in Guest',
            customerEmail: 'Guest@Example.com',
            customerPhone: '9876543210',
            orderType: 'dine_in',
            items: [{ menuItemId, quantity: 2 }],
            restaurantRepository: restaurantRepository as never,
            menuRepository: menuRepository as never,
            branchMenuOverrideRepository: branchMenuOverrideRepository as never,
            orderRepository: orderRepository as never,
            orderedItemRepository: orderedItemRepository as never,
            userRepository: userRepository as never,
        });

        expect(created).toMatchObject({
            _id: orderId,
            totalAmount: 500,
            orderType: 'dine_in',
            paymentMethod: 'cod',
            paymentStatus: 'paid',
            cashPayerContact: '9876543210',
            userDetails: {
                name: 'Walk-in Guest',
                email: 'guest@example.com',
                phone: '9876543210',
            },
        });
        expect(orderedItemRepository.createOrderedItem).toHaveBeenCalledTimes(1);
        expect(enqueueOrderReceiptEmail).toHaveBeenCalledWith(
            expect.objectContaining({
                orderId,
                recipientEmail: 'guest@example.com',
                paymentMethod: 'cod',
                paymentStatus: 'paid',
                totalAmount: 500,
            }),
        );

        jest.clearAllMocks();
        restaurantRepository.findRestaurantById.mockResolvedValue(restaurantDoc);
        orderRepository.createOrder.mockResolvedValue({
            _id: { toString: () => orderId },
            status: OrderStatus.CONFIRMED,
            createdAt: new Date('2026-12-17T12:00:00.000Z'),
        });

        await createCashOrderForBranch({
            restaurantId,
            actorId,
            customerName: 'Phone Only Guest',
            customerPhone: '9876543210',
            orderType: 'take_home',
            items: [{ menuItemId, quantity: 1 }],
            restaurantRepository: restaurantRepository as never,
            menuRepository: menuRepository as never,
            branchMenuOverrideRepository: branchMenuOverrideRepository as never,
            orderRepository: orderRepository as never,
            orderedItemRepository: orderedItemRepository as never,
            userRepository: userRepository as never,
        });

        expect(enqueueOrderReceiptEmail).not.toHaveBeenCalled();
    });
});
