import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, multerUpload, validateRequest, rateLimiter } from '../middlewares';
import {
    addGlobalProductValidator,
    addMenuRequestBodyValidator,
    adminProductBranchesQueryValidator,
    adminProductsQueryValidator,
    categoriesQueryValidator,
    createCategoryValidator,
    mongoIdParamsValidator,
    paginationValidator,
    updateCategoryValidator,
    updateGlobalProductValidator,
    updateMenuRequestBodyValidator,
} from '../utils';
import { MenuController } from '../controllers';
import { PERMISSIONS } from '../constants';

const menuController = container.resolve(MenuController);
const router: Router = express.Router();

// Public storefront showcase (must be before '/:menuItemId')
router.get(
    '/catalog/showcase',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    adminProductsQueryValidator,
    validateRequest,
    menuController.getPublicCatalogShowcase,
);

// Super Admin global catalog routes (must be before '/:menuItemId')
router.get(
    '/admin/products',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    adminProductsQueryValidator,
    validateRequest,
    menuController.getAdminProducts,
);

router.post(
    '/admin/products',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    addGlobalProductValidator,
    validateRequest,
    menuController.createAdminProduct,
);

router.get(
    '/admin/categories',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    categoriesQueryValidator,
    validateRequest,
    menuController.getCategories,
);

router.post(
    '/admin/categories',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    createCategoryValidator,
    validateRequest,
    menuController.createCategory,
);

router.patch(
    '/admin/categories/:categoryId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    [...mongoIdParamsValidator('categoryId'), ...updateCategoryValidator],
    validateRequest,
    menuController.updateCategory,
);

router.patch(
    '/admin/categories/:categoryId/toggle',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    mongoIdParamsValidator('categoryId'),
    validateRequest,
    menuController.toggleCategoryStatus,
);

router.patch(
    '/admin/products/:menuItemId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    mongoIdParamsValidator('menuItemId'),
    updateGlobalProductValidator,
    validateRequest,
    menuController.updateAdminProduct,
);

router.patch(
    '/admin/products/:menuItemId/toggle',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    mongoIdParamsValidator('menuItemId'),
    validateRequest,
    menuController.toggleAdminProductStatus,
);

router.get(
    '/admin/products/:menuItemId/branches',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    [...mongoIdParamsValidator('menuItemId'), ...adminProductBranchesQueryValidator],
    validateRequest,
    menuController.getAdminProductBranches,
);

router.patch(
    '/admin/products/:menuItemId/branches/:restaurantId/toggle',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    [...mongoIdParamsValidator('menuItemId'), ...mongoIdParamsValidator('restaurantId')],
    validateRequest,
    menuController.toggleAdminProductBranchOverride,
);

router.post(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.MENU_CREATE),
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
    auth(PERMISSIONS.MENU_UPDATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    mongoIdParamsValidator('menuItemId'),
    updateMenuRequestBodyValidator,
    validateRequest,
    menuController.editMenuItem,
);

router.patch(
    '/close-open/:menuItemId',
    checkCurrentUser,
    auth(PERMISSIONS.MENU_TOGGLE_STATUS),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    mongoIdParamsValidator('menuItemId'),
    validateRequest,
    menuController.closeOpenMenuItem,
);

export { router as menuRoutes };
