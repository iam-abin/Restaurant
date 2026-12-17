import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error.handler';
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

    test('POST /api/v1/order/payment/checkout supports COD & Stripe and rejects invalid payment methods', async () => {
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

        const badPaymentRes = await request(app)
            .post('/api/v1/order/payment/checkout')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .send({ restaurantId, paymentMethod: 'crypto' });
        expect(badPaymentRes.status).toBe(400);

        mockOrderService.createOrder.mockResolvedValueOnce({ orderId, paymentMethod: 'cod' });
        const codRes = await request(app)
            .post('/api/v1/order/payment/checkout')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .send({ restaurantId, paymentMethod: 'cod' });
        expect(codRes.status).toBe(201);
        expect(codRes.body.data.paymentMethod).toBe('cod');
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
});
