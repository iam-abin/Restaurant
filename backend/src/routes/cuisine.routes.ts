import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import { searchCuisineQuerySchema } from '../validations';
import { CuisineController } from '../controllers';
import { PERMISSIONS } from '../constants';

const cuisineController = container.resolve(CuisineController);
const router: Router = express.Router();

router.get(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.CUISINE_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    cuisineController.getCuisines,
);

router.get(
    '/search',
    checkCurrentUser,
    auth(PERMISSIONS.CUISINE_SEARCH),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ query: searchCuisineQuerySchema }),
    cuisineController.searchCuisine,
);

export { router as cuisineRoutes };
