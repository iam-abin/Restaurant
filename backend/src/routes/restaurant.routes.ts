import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, multerUpload, validateRequest, rateLimiter } from '../middlewares';
import {
    branchHolidayParamsSchema,
    createBranchSchema,
    createBranchStaffSchema,
    getBranchesQuerySchema,
    getBranchStaffQuerySchema,
    markBranchHolidaySchema,
    mongoIdParamsSchema,
    restaurantUpdateSchema,
    searchFilterRestaurantSchema,
    searchRequestQuerySchema,
    strictPaginationQuerySchema,
    updateBranchSchema,
    updateBranchStaffSchema,
    weeklyTimingBodySchema,
} from '../validations';
import { RestaurantController } from '../controllers';
import { PERMISSIONS } from '../constants';
import { COMPANY_USER_ROLES, UserRole } from '../types';

const restaurantController = container.resolve(RestaurantController);
const router: Router = express.Router();

router.get(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_READ_OWN),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    restaurantController.getMyRestaurant,
);

router.get(
    '/restaurants',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: strictPaginationQuerySchema }),
    restaurantController.getRestaurants,
);

router.get(
    '/branches',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: getBranchesQuerySchema }),
    restaurantController.getBranches,
);

router.post(
    '/branches',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_CREATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    validateRequest({ body: createBranchSchema }),
    restaurantController.createBranch,
);

router.patch(
    '/branches/:restaurantId',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    multerUpload.single('image'),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        body: updateBranchSchema,
    }),
    restaurantController.updateBranch,
);

router.patch(
    '/branches/:restaurantId/block',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_BLOCK),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ params: mongoIdParamsSchema('restaurantId') }),
    restaurantController.toggleBranchBlock,
);

router.get(
    '/branches/:restaurantId/staff',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_ADMIN_READ, PERMISSIONS.BRANCH_EXECUTIVE_READ], { mode: 'any' }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        query: getBranchStaffQuerySchema,
    }),
    restaurantController.getBranchStaff,
);

router.post(
    '/branches/:restaurantId/staff',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_ADMIN_CREATE, PERMISSIONS.BRANCH_EXECUTIVE_CREATE], { mode: 'any' }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        body: createBranchStaffSchema,
    }),
    restaurantController.createBranchStaff,
);

router.patch(
    '/branches/:restaurantId/staff/:userId',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_ADMIN_UPDATE, PERMISSIONS.BRANCH_EXECUTIVE_UPDATE], { mode: 'any' }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({
        params: mongoIdParamsSchema(['restaurantId', 'userId']),
        body: updateBranchStaffSchema,
    }),
    restaurantController.updateBranchStaff,
);

router.patch(
    '/branches/:restaurantId/staff/:userId/block',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_ADMIN_BLOCK, PERMISSIONS.BRANCH_EXECUTIVE_BLOCK], { mode: 'any' }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ params: mongoIdParamsSchema(['restaurantId', 'userId']) }),
    restaurantController.toggleBranchStaffBlock,
);

router.get(
    '/timings/default',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_READ, PERMISSIONS.BRANCH_READ_OWN], {
        mode: 'any',
        allowedRoles: [...COMPANY_USER_ROLES],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    restaurantController.getDefaultBranchTiming,
);

router.put(
    '/timings/default',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ body: weeklyTimingBodySchema }),
    restaurantController.updateDefaultBranchTiming,
);

router.get(
    '/branches/:restaurantId/timing',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_READ, PERMISSIONS.BRANCH_READ_OWN], {
        mode: 'any',
        allowedRoles: [...COMPANY_USER_ROLES],
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ params: mongoIdParamsSchema('restaurantId') }),
    restaurantController.getBranchTiming,
);

router.put(
    '/branches/:restaurantId/timing',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE, { allowedRoles: [UserRole.SUPER_ADMIN, UserRole.BRANCH_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        body: weeklyTimingBodySchema,
    }),
    restaurantController.updateBranchTiming,
);

router.post(
    '/branches/:restaurantId/timing/reset',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE, { allowedRoles: [UserRole.SUPER_ADMIN, UserRole.BRANCH_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ params: mongoIdParamsSchema('restaurantId') }),
    restaurantController.resetBranchTimingToDefault,
);

router.post(
    '/branches/:restaurantId/holidays',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE, { allowedRoles: [UserRole.SUPER_ADMIN, UserRole.BRANCH_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        body: markBranchHolidaySchema,
    }),
    restaurantController.markBranchHoliday,
);

router.delete(
    '/branches/:restaurantId/holidays/:date',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE, { allowedRoles: [UserRole.SUPER_ADMIN, UserRole.BRANCH_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ params: branchHolidayParamsSchema }),
    restaurantController.removeBranchHoliday,
);

router.get(
    '/search',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ query: searchRequestQuerySchema }),
    restaurantController.searchRestaurant,
);

router.get(
    '/search-filter',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ query: searchFilterRestaurantSchema }),
    restaurantController.searchFilterRestaurant,
);

router.get(
    '/:restaurantId',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ params: mongoIdParamsSchema('restaurantId') }),
    restaurantController.getARestaurant,
);

router.patch(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    validateRequest({ body: restaurantUpdateSchema }),
    restaurantController.editRestaurant,
);

export { router as restaurantRoutes };
