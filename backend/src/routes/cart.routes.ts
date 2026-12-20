import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import {
    addToCartSchema,
    mongoIdParamsSchema,
    strictPaginationQuerySchema,
    updateCartSchema,
} from '../validations';
import { CartController } from '../controllers';
import { PERMISSIONS } from '../constants';
import { UserRole } from '../types';

const cartController = container.resolve(CartController);
const router: Router = express.Router();

router.post(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.CART_CREATE, {
        allowedRoles: [UserRole.USER],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ body: addToCartSchema }),
    cartController.addToCart,
);

router.get(
    '/:restaurantId',
    checkCurrentUser,
    auth(PERMISSIONS.CART_READ, {
        allowedRoles: [UserRole.USER],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        query: strictPaginationQuerySchema,
    }),
    cartController.getCartItems,
);

router.patch(
    '/quantity/:cartItemId',
    checkCurrentUser,
    auth(PERMISSIONS.CART_UPDATE, {
        allowedRoles: [UserRole.USER],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({
        params: mongoIdParamsSchema('cartItemId'),
        body: updateCartSchema,
    }),
    cartController.updateQuantity,
);

router.delete(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.CART_DELETE, {
        allowedRoles: [UserRole.USER],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    cartController.removeCartItems,
);

router.delete(
    '/:cartItemId',
    checkCurrentUser,
    auth(PERMISSIONS.CART_DELETE, {
        allowedRoles: [UserRole.USER],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ params: mongoIdParamsSchema('cartItemId') }),
    cartController.removeCartItem,
);

export { router as cartRoutes };
