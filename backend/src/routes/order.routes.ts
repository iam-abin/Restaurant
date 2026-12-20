import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter, idempotencyMiddleware } from '../middlewares';
import {
    checkoutOrderSchema,
    collectCashPaymentSchema,
    createCashOrderSchema,
    mongoIdParamsSchema,
    pendingCashOrdersQuerySchema,
    strictPaginationQuerySchema,
    stripeSessionParamsSchema,
    updateOrderStatusSchema,
} from '../validations';
import { OrderController } from '../controllers';
import { PERMISSIONS } from '../constants';
import { UserRole } from '../types';

const orderController = container.resolve(OrderController);
const router: Router = express.Router();
const webhookRouter: Router = express.Router();

webhookRouter.post('/stripe/confirm-order', orderController.confirmOrderStripeWebhook);

router.get(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_READ_OWN, {
        allowedRoles: [UserRole.USER],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: strictPaginationQuerySchema }),
    orderController.getMyOrders,
);

router.post(
    '/payment/checkout',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_CREATE, {
        allowedRoles: [UserRole.USER],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    validateRequest({ body: checkoutOrderSchema }),
    idempotencyMiddleware(),
    orderController.addOrder,
);

router.get(
    '/payment/verify/:sessionId',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_READ_OWN, {
        allowedRoles: [UserRole.USER],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ params: stripeSessionParamsSchema }),
    orderController.verifyCheckoutSession,
);

router.get(
    '/restaurant/:restaurantId',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_READ_BRANCH),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        query: strictPaginationQuerySchema,
    }),
    orderController.getRestaurantOrders,
);

router.patch(
    '/restaurant/status/:orderId',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_UPDATE_STATUS),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({
        params: mongoIdParamsSchema('orderId'),
        body: updateOrderStatusSchema,
    }),
    orderController.updateOrderStatus,
);

router.get(
    '/restaurant/:restaurantId/pending-cash',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_READ_BRANCH, {
        allowedRoles: [UserRole.BRANCH_ADMIN],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        query: pendingCashOrdersQuerySchema,
    }),
    orderController.getPendingCashOrders,
);

router.patch(
    '/restaurant/:orderId/collect-cash',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_UPDATE_STATUS, {
        allowedRoles: [UserRole.BRANCH_ADMIN],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({
        params: mongoIdParamsSchema('orderId'),
        body: collectCashPaymentSchema,
    }),
    orderController.collectCashPayment,
);

router.post(
    '/restaurant/:restaurantId/cash-order',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_UPDATE_STATUS, {
        allowedRoles: [UserRole.BRANCH_ADMIN],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        body: createCashOrderSchema,
    }),
    idempotencyMiddleware(),
    orderController.createCashOrder,
);

export { router as orderRoutes, webhookRouter as stripeWebhookRoutes };
