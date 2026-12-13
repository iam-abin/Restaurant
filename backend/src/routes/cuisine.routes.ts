import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import { searchCuisineValidator } from '../utils';
import { CuisineController } from '../controllers';
import { UserRole } from '../types';

const cuisineController = container.resolve(CuisineController);
const router: Router = express.Router();

router.get(
    '/',
    checkCurrentUser,
    auth(UserRole.USER),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    cuisineController.getCuisines,
);

router.get(
    '/search',
    checkCurrentUser,
    auth(UserRole.RESTAURANT),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    searchCuisineValidator,
    validateRequest,
    cuisineController.searchCuisine,
);
export { router as cuisineRoutes };
