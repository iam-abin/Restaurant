import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error-handler.middleware';
import { PERMISSIONS } from '../../src/constants';
import { OrderStatus, TokenType, UserRole } from '../../src/types';
import { createJwtAccessToken } from '../../src/utils';

const mockOrderService = {
    createOrder: jest.fn(),
    verifyCheckoutSession: jest.fn(),
    confirmOrder: jest.fn(),
    getRestaurantOrders: jest.fn(),
    getMyOrders: jest.fn(),
    updateOrderStatus: jest.fn(),
    getPendingCashOrders: jest.fn(),
    collectCashPayment: jest.fn(),
    createCashOrder: jest.fn(),
};
const mockCartService = {
    createCartItem: jest.fn(),
    getCartItemsByRestaurant: jest.fn(),
    updateItemQuantity: jest.fn(),
    removeCartItems: jest.fn(),
    removeCartItem: jest.fn(),
};
const mockRbacService = {
    hasPermissions: jest.fn().mockResolvedValue(true),
    getEffectivePermissionsForAccount: jest.fn(),
};
const mockSessionService = {
    validateActiveSession: jest.fn().mockResolvedValue(true),
};
const mockUserRepo = {
    findUserById: jest.fn(),
};
const mockCompanyUserRepo = {
    findById: jest.fn(),
};

jest.mock('../../src/config/redis', () => ({
    redisClient: { status: 'wait', on: jest.fn() },
    isRedisReady: () => false,
    connectRedis: jest.fn(),
    disconnectRedis: jest.fn(),
    createBullMqConnection: jest.fn(),
}));

jest.mock('../../src/services', () => {
    const actual = jest.requireActual('../../src/services');
    return {
        ...actual,
        OrderService: jest.fn(() => mockOrderService),
        CartService: jest.fn(() => mockCartService),
        RbacService: jest.fn(() => mockRbacService),
        SessionService: jest.fn(() => mockSessionService),
    };
});

jest.mock('../../src/database/repositories', () => {
    const actual = jest.requireActual('../../src/database/repositories');
    return {
        ...actual,
        UserRepository: jest.fn(() => mockUserRepo),
        CompanyUserRepository: jest.fn(() => mockCompanyUserRepo),
    };
});

import { orderRoutes, stripeWebhookRoutes } from '../../src/routes/order.routes';
import { cartRoutes } from '../../src/routes/cart.routes';

const createTestApp = () => {
    const app = express();
    app.use(cookieParser());
    app.use('/api/v1/webhook', express.raw({ type: 'application/json' }), stripeWebhookRoutes);
    app.use(express.json());
    app.use('/api/v1/order', orderRoutes);
    app.use('/api/v1/cart', cartRoutes);
    app.use(errorHandler);
    return app;
};

describe('Order, Cart & Stripe Webhook Routes (Supertest)', () => {
    const app = createTestApp();
    const customerId = '507f1f77bcf86cd799439011';
    const restaurantId = '507f1f77bcf86cd799439012';
    const orderId = '507f1f77bcf86cd799439013';

    beforeEach(() => {
        jest.clearAllMocks();
        mockSessionService.validateActiveSession.mockResolvedValue(true);
        mockRbacService.hasPermissions.mockResolvedValue(true);
    });

    test('POST /api/v1/cart validates payload and creates cart item for authenticated customer', async () => {
        const token = createJwtAccessToken({
            userId: customerId,
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-u',
        });
        mockUserRepo.findUserById.mockResolvedValue({
            _id: customerId,
            name: 'Cust',
            email: 'cust@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.CART_CREATE]);

        const badRes = await request(app)
            .post('/api/v1/cart')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .send({ itemId: 'bad', restaurantId });
        expect(badRes.status).toBe(400);

        mockCartService.createCartItem.mockResolvedValueOnce({ _id: 'cart-1', itemId: orderId });
        const okRes = await request(app)
            .post('/api/v1/cart')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .send({ itemId: orderId, restaurantId });
        expect(okRes.status).toBe(201);
        expect(okRes.body.data._id).toBe('cart-1');
    });

    test('POST /api/v1/cart rejects non-customer roles (admin, branchAdmin, branchExecutive) with 403', async () => {
        for (const blockedRole of [
            UserRole.SUPER_ADMIN,
            UserRole.ADMIN,
            UserRole.BRANCH_ADMIN,
            UserRole.BRANCH_EXECUTIVE,
        ]) {
            const token = createJwtAccessToken({
                userId: '507f1f77bcf86cd799439022',
                role: blockedRole,
                userType: 'company',
                sessionId: `sess-${blockedRole}`,
            });
            mockCompanyUserRepo.findById.mockResolvedValueOnce({
                _id: '507f1f77bcf86cd799439022',
                name: 'Company User',
                email: 'company@test.com',
                isVerified: true,
                isBlocked: false,
            });

            const res = await request(app)
                .post('/api/v1/cart')
                .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
                .send({ itemId: orderId, restaurantId });
            expect(res.status).toBe(403);
        }
    });

    test('POST /api/v1/order/payment/checkout allows only customers, enforces take_home/dine_in & Stripe-only payment', async () => {
        const companyToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439022',
            role: UserRole.ADMIN,
            userType: 'company',
            sessionId: 'sess-admin',
        });
        mockCompanyUserRepo.findById.mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439022',
            name: 'Admin',
            email: 'admin@test.com',
            isVerified: true,
            isBlocked: false,
        });
        const nonCustomerRes = await request(app)
            .post('/api/v1/order/payment/checkout')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${companyToken}`])
            .send({ restaurantId, orderType: 'take_home', paymentMethod: 'stripe' });
        expect(nonCustomerRes.status).toBe(403);

        const token = createJwtAccessToken({
            userId: customerId,
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-u',
        });
        mockUserRepo.findUserById.mockResolvedValue({
            _id: customerId,
            name: 'Cust',
            email: 'cust@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.ORDER_CREATE]);

        const codRejectedRes = await request(app)
            .post('/api/v1/order/payment/checkout')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .send({ restaurantId, paymentMethod: 'cod' });
        expect(codRejectedRes.status).toBe(400);

        const invalidTypeRes = await request(app)
            .post('/api/v1/order/payment/checkout')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .send({ restaurantId, orderType: 'delivery', paymentMethod: 'stripe' });
        expect(invalidTypeRes.status).toBe(400);

        mockOrderService.createOrder.mockResolvedValueOnce({
            orderId,
            paymentMethod: 'stripe',
            orderType: 'dine_in',
            stripePaymentUrl: 'https://checkout.stripe.com/pay/cs_ok_1',
        });
        const okRes = await request(app)
            .post('/api/v1/order/payment/checkout')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .send({ restaurantId, orderType: 'dine_in', paymentMethod: 'stripe' });
        expect(okRes.status).toBe(201);
        expect(okRes.body.data.paymentMethod).toBe('stripe');
    });

    test('PATCH /api/v1/order/restaurant/status/:orderId rejects outfordelivery and allows preparing/delivered', async () => {
        const branchToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439022',
            role: UserRole.BRANCH_ADMIN,
            userType: 'company',
            sessionId: 'sess-ba',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439022',
            name: 'BA',
            email: 'ba@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([
            PERMISSIONS.ORDER_UPDATE_STATUS,
        ]);

        const rejectedRes = await request(app)
            .patch(`/api/v1/order/restaurant/status/${orderId}`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`])
            .send({ status: 'outfordelivery' });
        expect(rejectedRes.status).toBe(400);

        mockOrderService.updateOrderStatus.mockResolvedValueOnce({
            _id: orderId,
            status: OrderStatus.DELIVERED,
        });
        const okRes = await request(app)
            .patch(`/api/v1/order/restaurant/status/${orderId}`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`])
            .send({ status: OrderStatus.DELIVERED });
        expect(okRes.status).toBe(200);
        expect(okRes.body.data.status).toBe(OrderStatus.DELIVERED);
    });

    test('POST /api/v1/webhook/stripe/confirm-order preserves raw Buffer payload for Stripe verification', async () => {
        mockOrderService.confirmOrder.mockResolvedValueOnce({ _id: orderId, status: OrderStatus.CONFIRMED });

        const rawPayload = Buffer.from(JSON.stringify({ id: 'evt_1' }));
        const res = await request(app)
            .post('/api/v1/webhook/stripe/confirm-order')
            .set('Content-Type', 'application/json')
            .set('stripe-signature', 'sig_test_123')
            .send(rawPayload);

        expect(res.status).toBe(200);
        expect(Buffer.isBuffer(mockOrderService.confirmOrder.mock.calls[0][1])).toBe(true);
        expect(mockOrderService.confirmOrder.mock.calls[0][2]).toBe('sig_test_123');
    });

    test('GET /api/v1/order/restaurant/:restaurantId/pending-cash enforces Branch Admin role and validates contact', async () => {
        const execToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439033',
            role: UserRole.BRANCH_EXECUTIVE,
            userType: 'company',
            sessionId: 'sess-exec',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439033',
            name: 'Staff',
            email: 'staff@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([
            PERMISSIONS.ORDER_READ_BRANCH,
            PERMISSIONS.ORDER_UPDATE_STATUS,
        ]);

        const forbiddenRes = await request(app)
            .get(`/api/v1/order/restaurant/${restaurantId}/pending-cash?contact=cust@test.com`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${execToken}`]);
        expect(forbiddenRes.status).toBe(403);

        const branchToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439022',
            role: UserRole.BRANCH_ADMIN,
            userType: 'company',
            sessionId: 'sess-ba',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439022',
            name: 'BA',
            email: 'ba@test.com',
            isVerified: true,
            isBlocked: false,
        });

        const invalidRes = await request(app)
            .get(`/api/v1/order/restaurant/${restaurantId}/pending-cash?contact=ab`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`]);
        expect(invalidRes.status).toBe(400);

        mockOrderService.getPendingCashOrders.mockResolvedValueOnce([{ _id: orderId, totalAmount: 250 }]);
        const okRes = await request(app)
            .get(`/api/v1/order/restaurant/${restaurantId}/pending-cash?contact=cust@test.com`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`]);
        expect(okRes.status).toBe(200);
        expect(okRes.body.data).toHaveLength(1);
    });

    test('PATCH /api/v1/order/restaurant/:orderId/collect-cash enforces Branch Admin role and collects cash', async () => {
        const execToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439033',
            role: UserRole.BRANCH_EXECUTIVE,
            userType: 'company',
            sessionId: 'sess-exec',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439033',
            name: 'Staff',
            email: 'staff@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([
            PERMISSIONS.ORDER_READ_BRANCH,
            PERMISSIONS.ORDER_UPDATE_STATUS,
        ]);

        const forbiddenRes = await request(app)
            .patch(`/api/v1/order/restaurant/${orderId}/collect-cash`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${execToken}`])
            .send({ customerContact: '9876543210' });
        expect(forbiddenRes.status).toBe(403);

        const branchToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439022',
            role: UserRole.BRANCH_ADMIN,
            userType: 'company',
            sessionId: 'sess-ba',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439022',
            name: 'BA',
            email: 'ba@test.com',
            isVerified: true,
            isBlocked: false,
        });

        const invalidRes = await request(app)
            .patch(`/api/v1/order/restaurant/${orderId}/collect-cash`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`])
            .send({ customerContact: '12' });
        expect(invalidRes.status).toBe(400);

        mockOrderService.collectCashPayment.mockResolvedValueOnce({
            _id: orderId,
            paymentStatus: 'paid',
            cashPayerContact: '9876543210',
        });
        const okRes = await request(app)
            .patch(`/api/v1/order/restaurant/${orderId}/collect-cash`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`])
            .send({ customerContact: '9876543210' });
        expect(okRes.status).toBe(200);
        expect(okRes.body.data.paymentStatus).toBe('paid');
        expect(okRes.body.data.cashPayerContact).toBe('9876543210');
    });

    test('POST /api/v1/order/restaurant/:restaurantId/cash-order enforces Branch Admin role, validates customer name/email/phone & items, and creates order', async () => {
        const execToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439033',
            role: UserRole.BRANCH_EXECUTIVE,
            userType: 'company',
            sessionId: 'sess-exec',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439033',
            name: 'Staff',
            email: 'staff@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([
            PERMISSIONS.ORDER_READ_BRANCH,
            PERMISSIONS.ORDER_UPDATE_STATUS,
        ]);

        const menuItemId = '507f1f77bcf86cd799439088';
        const validPayload = {
            customerName: 'Abin Varghese',
            customerEmail: 'abin@example.com',
            customerPhone: '9876543210',
            orderType: 'take_home',
            items: [{ menuItemId, quantity: 2 }],
        };

        const forbiddenRes = await request(app)
            .post(`/api/v1/order/restaurant/${restaurantId}/cash-order`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${execToken}`])
            .send(validPayload);
        expect(forbiddenRes.status).toBe(403);

        const branchToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439022',
            role: UserRole.BRANCH_ADMIN,
            userType: 'company',
            sessionId: 'sess-ba',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439022',
            name: 'BA',
            email: 'ba@test.com',
            isVerified: true,
            isBlocked: false,
        });

        const missingContactRes = await request(app)
            .post(`/api/v1/order/restaurant/${restaurantId}/cash-order`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`])
            .send({ customerName: 'Abin', items: [{ menuItemId, quantity: 1 }] });
        expect(missingContactRes.status).toBe(400);

        mockOrderService.createCashOrder.mockResolvedValueOnce({
            _id: orderId,
            paymentMethod: 'cod',
            paymentStatus: 'paid',
            totalAmount: 500,
        });
        const okRes = await request(app)
            .post(`/api/v1/order/restaurant/${restaurantId}/cash-order`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`])
            .send(validPayload);
        expect(okRes.status).toBe(201);
        expect(okRes.body.data.paymentStatus).toBe('paid');
        expect(mockOrderService.createCashOrder).toHaveBeenCalledWith(
            restaurantId,
            '507f1f77bcf86cd799439022',
            validPayload,
        );
    });

    test('POST /api/v1/order/payment/checkout enforces Idempotency-Key replay and conflict on mismatch', async () => {
        const token = createJwtAccessToken({
            userId: customerId,
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-u',
        });
        mockUserRepo.findUserById.mockResolvedValue({
            _id: customerId,
            name: 'Cust',
            email: 'cust@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.ORDER_CREATE]);

        mockOrderService.createOrder.mockResolvedValueOnce({
            orderId,
            paymentMethod: 'stripe',
            stripePaymentUrl: 'https://checkout.stripe.com/pay/cs_idem_1',
        });

        const firstRes = await request(app)
            .post('/api/v1/order/payment/checkout')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .set('Idempotency-Key', 'route-idem-key-1234')
            .send({ restaurantId, paymentMethod: 'stripe' });
        expect(firstRes.status).toBe(201);

        const replayRes = await request(app)
            .post('/api/v1/order/payment/checkout')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .set('Idempotency-Key', 'route-idem-key-1234')
            .send({ paymentMethod: 'stripe', restaurantId });
        expect(replayRes.status).toBe(201);
        expect(replayRes.headers['idempotency-replayed']).toBe('true');
        expect(replayRes.body).toEqual(firstRes.body);
        expect(mockOrderService.createOrder).toHaveBeenCalledTimes(1);

        const conflictRes = await request(app)
            .post('/api/v1/order/payment/checkout')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .set('Idempotency-Key', 'route-idem-key-1234')
            .send({ restaurantId, paymentMethod: 'stripe', orderType: 'dine_in' });
        expect(conflictRes.status).toBe(409);
    });
});
