import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import {
    checkoutOrderSchema,
    mongoIdParamsSchema,
    strictPaginationQuerySchema,
    updateOrderStatusSchema,
} from '../validations';
import { OrderController } from '../controllers';
import { PERMISSIONS } from '../constants';

const orderController = container.resolve(OrderController);
const router: Router = express.Router();

router.get(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_READ_OWN),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: strictPaginationQuerySchema }),
    orderController.getMyOrders,
);

router.post(
    '/payment/checkout',
    checkCurrentUser,
    auth(PERMISSIONS.ORDER_CREATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    validateRequest({ body: checkoutOrderSchema }),
    orderController.addOrder,
);

router.post('/stripe/confirm-order', orderController.confirmOrderStripeWebhook);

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

export { router as orderRoutes };
