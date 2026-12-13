import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import {
    addToCartRequestBodyValidator,
    mongoIdParamsValidator,
    paginationValidator,
    updateCartRequestBodyValidator,
} from '../utils';
import { CartController } from '../controllers';
import { PERMISSIONS } from '../constants';

const cartController = container.resolve(CartController);
const router: Router = express.Router();

router.post(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.CART_CREATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    addToCartRequestBodyValidator,
    validateRequest,
    cartController.addToCart,
);

router.get(
    '/:restaurantId',
    checkCurrentUser,
    auth(PERMISSIONS.CART_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    mongoIdParamsValidator('restaurantId'),
    paginationValidator,
    validateRequest,
    cartController.getCartItems,
);

router.patch(
    '/quantity/:cartItemId',
    checkCurrentUser,
    auth(PERMISSIONS.CART_UPDATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    mongoIdParamsValidator('cartItemId'),
    updateCartRequestBodyValidator,
    validateRequest,
    cartController.updateQuantity,
);

router.delete(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.CART_DELETE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    cartController.removeCartItems,
);

router.delete(
    '/:cartItemId',
    checkCurrentUser,
    auth(PERMISSIONS.CART_DELETE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    mongoIdParamsValidator('cartItemId'),
    validateRequest,
    cartController.removeCartItem,
);

export { router as cartRoutes };
