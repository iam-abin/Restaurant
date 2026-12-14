import express, { Router } from 'express';
import { container } from 'tsyringe';
import { ProfileController } from '../controllers';
import {
    getCustomerOrdersQuerySchema,
    getCustomersAdminQuerySchema,
    mongoIdParamsSchema,
    searchRequestQuerySchema,
    strictPaginationQuerySchema,
    updateCustomerAdminSchema,
    updateProfileSchema,
} from '../validations';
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
    validateRequest({ query: strictPaginationQuerySchema }),
    profileController.getProfiles,
);

router.get(
    '/search',
    checkCurrentUser,
    auth(PERMISSIONS.USER_SEARCH),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: searchRequestQuerySchema }),
    profileController.searchProfile,
);

router.get(
    '/customers',
    checkCurrentUser,
    auth(PERMISSIONS.USER_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: getCustomersAdminQuerySchema }),
    profileController.getCustomersAdmin,
);

router.get(
    '/customers/:userId/orders',
    checkCurrentUser,
    auth(PERMISSIONS.USER_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({
        params: mongoIdParamsSchema('userId'),
        query: getCustomerOrdersQuerySchema,
    }),
    profileController.getCustomerOrdersAdmin,
);

router.patch(
    '/customers/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.USER_BLOCK),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({
        params: mongoIdParamsSchema('userId'),
        body: updateCustomerAdminSchema,
    }),
    profileController.updateCustomerAdmin,
);

router.patch(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.PROFILE_UPDATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ body: updateProfileSchema }),
    profileController.editProfile,
);

export { router as profileRoutes };
