import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, multerUpload, validateRequest, rateLimiter } from '../middlewares';
import {
    createBranchStaffValidator,
    createBranchValidator,
    getBranchesQueryValidator,
    getBranchStaffQueryValidator,
    mongoIdParamsValidator,
    paginationValidator,
    restaurantUpdateValidator,
    searchRequestQueryValidator,
    searchFilterRestaurantValidator,
    updateBranchStaffValidator,
    updateBranchValidator,
} from '../utils';
import { RestaurantController } from '../controllers';
import { PERMISSIONS } from '../constants';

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
    paginationValidator,
    validateRequest,
    restaurantController.getRestaurants,
);

router.get(
    '/branches',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    getBranchesQueryValidator,
    validateRequest,
    restaurantController.getBranches,
);

router.post(
    '/branches',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_CREATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    createBranchValidator,
    validateRequest,
    restaurantController.createBranch,
);

router.patch(
    '/branches/:restaurantId',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_UPDATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    multerUpload.single('image'),
    mongoIdParamsValidator('restaurantId'),
    updateBranchValidator,
    validateRequest,
    restaurantController.updateBranch,
);

router.patch(
    '/branches/:restaurantId/block',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_BLOCK),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    mongoIdParamsValidator('restaurantId'),
    validateRequest,
    restaurantController.toggleBranchBlock,
);

router.get(
    '/branches/:restaurantId/staff',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_ADMIN_READ, PERMISSIONS.BRANCH_EXECUTIVE_READ], { mode: 'any' }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    mongoIdParamsValidator('restaurantId'),
    getBranchStaffQueryValidator,
    validateRequest,
    restaurantController.getBranchStaff,
);

router.post(
    '/branches/:restaurantId/staff',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_ADMIN_CREATE, PERMISSIONS.BRANCH_EXECUTIVE_CREATE], { mode: 'any' }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    mongoIdParamsValidator('restaurantId'),
    createBranchStaffValidator,
    validateRequest,
    restaurantController.createBranchStaff,
);

router.patch(
    '/branches/:restaurantId/staff/:userId',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_ADMIN_UPDATE, PERMISSIONS.BRANCH_EXECUTIVE_UPDATE], { mode: 'any' }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    [
        ...mongoIdParamsValidator('restaurantId'),
        ...mongoIdParamsValidator('userId'),
        ...updateBranchStaffValidator,
    ],
    validateRequest,
    restaurantController.updateBranchStaff,
);

router.patch(
    '/branches/:restaurantId/staff/:userId/block',
    checkCurrentUser,
    auth([PERMISSIONS.BRANCH_ADMIN_BLOCK, PERMISSIONS.BRANCH_EXECUTIVE_BLOCK], { mode: 'any' }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    [...mongoIdParamsValidator('restaurantId'), ...mongoIdParamsValidator('userId')],
    validateRequest,
    restaurantController.toggleBranchStaffBlock,
);

router.get(
    '/search',
    checkCurrentUser,
    auth(PERMISSIONS.BRANCH_READ),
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
    auth(PERMISSIONS.BRANCH_UPDATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    restaurantUpdateValidator,
    validateRequest,
    restaurantController.editRestaurant,
);

export { router as restaurantRoutes };
