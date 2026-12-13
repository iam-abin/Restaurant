import express, { Router } from 'express';
import { container } from 'tsyringe';
import { ProfileController } from '../controllers';
import {
    paginationValidator,
    searchRequestQueryValidator,
    updateProfileRequestBodyValidator,
} from '../utils';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import { UserRole } from '../types';

const profileController = container.resolve(ProfileController);
const router: Router = express.Router();

router.get(
    '/',
    checkCurrentUser,
    auth(UserRole.USER),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    profileController.getProfile,
);

router.get(
    '/users',
    checkCurrentUser,
    auth(UserRole.ADMIN),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    paginationValidator,
    validateRequest,
    profileController.getProfiles,
);

router.get(
    '/search',
    checkCurrentUser,
    auth(UserRole.ADMIN),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    searchRequestQueryValidator,
    validateRequest,
    profileController.searchProfile,
);

router.patch(
    '/',
    checkCurrentUser,
    auth(UserRole.USER),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    updateProfileRequestBodyValidator,
    validateRequest,
    profileController.editProfile,
);

export { router as profileRoutes };
