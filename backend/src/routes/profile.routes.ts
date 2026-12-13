import express, { Router } from 'express';
import { container } from 'tsyringe';
import { ProfileController } from '../controllers';
import {
    getCustomerOrdersQueryValidator,
    getCustomersAdminQueryValidator,
    mongoIdParamsValidator,
    paginationValidator,
    searchRequestQueryValidator,
    updateCustomerAdminValidator,
    updateProfileRequestBodyValidator,
} from '../utils';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import { PERMISSIONS } from '../constants';

const profileController = container.resolve(ProfileController);
const router: Router = express.Router();

router.get(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.PROFILE_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    profileController.getProfile,
);

router.get(
    '/users',
    checkCurrentUser,
    auth(PERMISSIONS.USER_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    paginationValidator,
    validateRequest,
    profileController.getProfiles,
);

router.get(
    '/search',
    checkCurrentUser,
    auth(PERMISSIONS.USER_SEARCH),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    searchRequestQueryValidator,
    validateRequest,
    profileController.searchProfile,
);

router.get(
    '/customers',
    checkCurrentUser,
    auth(PERMISSIONS.USER_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    getCustomersAdminQueryValidator,
    validateRequest,
    profileController.getCustomersAdmin,
);

router.get(
    '/customers/:userId/orders',
    checkCurrentUser,
    auth(PERMISSIONS.USER_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    [...mongoIdParamsValidator('userId'), ...getCustomerOrdersQueryValidator],
    validateRequest,
    profileController.getCustomerOrdersAdmin,
);

router.patch(
    '/customers/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.USER_BLOCK),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    [...mongoIdParamsValidator('userId'), ...updateCustomerAdminValidator],
    validateRequest,
    profileController.updateCustomerAdmin,
);

router.patch(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.PROFILE_UPDATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    updateProfileRequestBodyValidator,
    validateRequest,
    profileController.editProfile,
);

export { router as profileRoutes };
