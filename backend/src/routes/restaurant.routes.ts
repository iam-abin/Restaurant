import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, multerUpload, validateRequest, rateLimiter } from '../middlewares';
import {
    mongoIdParamsValidator,
    paginationValidator,
    restaurantUpdateValidator,
    searchRequestQueryValidator,
    searchFilterRestaurantValidator,
} from '../utils';
import { RestaurantController } from '../controllers';
import { UserRole } from '../types';

const restaurantController = container.resolve(RestaurantController);
const router: Router = express.Router();

router.get(
    '/',
    checkCurrentUser,
    auth(UserRole.RESTAURANT),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    restaurantController.getMyRestaurant,
);

router.get(
    '/restaurants',
    checkCurrentUser,
    auth(UserRole.ADMIN),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    paginationValidator,
    validateRequest,
    restaurantController.getRestaurants,
);

router.get(
    '/search',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    searchRequestQueryValidator,
    validateRequest,
    restaurantController.searchRestaurant,
);

router.get(
    '/search-filter',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    searchFilterRestaurantValidator,
    validateRequest,
    restaurantController.searchFilterRestaurant,
);

router.get(
    '/:restaurantId',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    mongoIdParamsValidator('restaurantId'),
    validateRequest,
    restaurantController.getARestaurant,
);

router.patch(
    '/',
    checkCurrentUser,
    auth(UserRole.RESTAURANT),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    restaurantUpdateValidator,
    validateRequest,
    restaurantController.editRestaurant,
);

export { router as restaurantRoutes };
