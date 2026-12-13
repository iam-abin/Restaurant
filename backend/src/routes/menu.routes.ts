import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, multerUpload, validateRequest, rateLimiter } from '../middlewares';
import {
    addMenuRequestBodyValidator,
    updateMenuRequestBodyValidator,
    mongoIdParamsValidator,
    paginationValidator,
} from '../utils';
import { MenuController } from '../controllers';
import { UserRole } from '../types';

const menuController = container.resolve(MenuController);
const router: Router = express.Router();

router.post(
    '/',
    checkCurrentUser,
    auth(UserRole.RESTAURANT),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    addMenuRequestBodyValidator,
    validateRequest,
    menuController.addMenuItem,
);

router.get(
    '/:menuItemId',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    mongoIdParamsValidator('menuItemId'),
    validateRequest,
    menuController.getMenuItem,
);

router.get(
    '/restaurant/:restaurantId',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    mongoIdParamsValidator('restaurantId'),
    paginationValidator,
    validateRequest,
    menuController.getMenu,
);

router.patch(
    '/:menuItemId',
    checkCurrentUser,
    auth(UserRole.RESTAURANT),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    mongoIdParamsValidator('menuItemId'),
    updateMenuRequestBodyValidator,
    validateRequest,
    menuController.editMenuItem,
);

router.patch(
    '/close-open/:menuItemId',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    mongoIdParamsValidator('menuItemId'),
    validateRequest,
    menuController.closeOpenMenuItem,
);

export { router as menuRoutes };
