import express, { Router } from 'express';
import { container } from 'tsyringe';
import { FeatureSettingsController } from '../controllers';
import { PERMISSIONS } from '../constants';
import { auth, checkCurrentUser, multerUpload, rateLimiter, validateRequest } from '../middlewares';
import { UserRole } from '../types';
import {
    mongoIdParamsSchema,
    updateBranchFeatureSettingsSchema,
    updateLandingShowcaseSchema,
    updatePlatformFeatureSettingsSchema,
} from '../validations';

const featureSettingsController = container.resolve(FeatureSettingsController);
const router: Router = express.Router();

router.get(
    '/public',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 200 }),
    featureSettingsController.getPublicPlatformFeatures,
);

router.get(
    '/public/branches/:restaurantId',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 200 }),
    validateRequest({ params: mongoIdParamsSchema('restaurantId') }),
    featureSettingsController.getPublicBranchFeatures,
);

router.get(
    '/public/landing-showcase',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 200 }),
    featureSettingsController.getPublicLandingShowcase,
);

router.get(
    '/platform/landing-showcase',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_READ, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    featureSettingsController.getPlatformLandingShowcase,
);

router.put(
    '/platform/landing-showcase',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    multerUpload.array('bannerImages', 4),
    validateRequest({ body: updateLandingShowcaseSchema }),
    featureSettingsController.updatePlatformLandingShowcase,
);

router.get(
    '/platform',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_READ, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    featureSettingsController.getPlatformFeatures,
);

router.put(
    '/platform',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ body: updatePlatformFeatureSettingsSchema }),
    featureSettingsController.updatePlatformFeatures,
);

router.get(
    '/branches/:restaurantId',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_READ, PERMISSIONS.BRANCH_READ_OWN], {
        mode: 'any',
        allowedRoles: [UserRole.SUPER_ADMIN, UserRole.BRANCH_ADMIN],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ params: mongoIdParamsSchema('restaurantId') }),
    featureSettingsController.getBranchFeatures,
);

router.put(
    '/branches/:restaurantId',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE, { allowedRoles: [UserRole.SUPER_ADMIN, UserRole.BRANCH_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        body: updateBranchFeatureSettingsSchema,
    }),
    featureSettingsController.updateBranchFeatures,
);

router.post(
    '/branches/:restaurantId/reset',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE, { allowedRoles: [UserRole.SUPER_ADMIN, UserRole.BRANCH_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ params: mongoIdParamsSchema('restaurantId') }),
    featureSettingsController.resetBranchFeatures,
);

export { router as featureSettingsRoutes };
