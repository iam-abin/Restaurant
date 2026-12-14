import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, multerUpload, validateRequest, rateLimiter } from '../middlewares';
import {
    addGlobalProductSchema,
    addMenuSchema,
    adminProductBranchesQuerySchema,
    adminProductsQuerySchema,
    categoriesQuerySchema,
    createCategorySchema,
    mongoIdParamsSchema,
    strictPaginationQuerySchema,
    updateCategorySchema,
    updateGlobalProductSchema,
    updateMenuSchema,
} from '../validations';
import { MenuController } from '../controllers';
import { PERMISSIONS } from '../constants';

const menuController = container.resolve(MenuController);
const router: Router = express.Router();

// Public storefront showcase (must be before '/:menuItemId')
router.get(
    '/catalog/showcase',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ query: adminProductsQuerySchema }),
    menuController.getPublicCatalogShowcase,
);

// Super Admin global catalog routes (must be before '/:menuItemId')
router.get(
    '/admin/products',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: adminProductsQuerySchema }),
    menuController.getAdminProducts,
);

router.post(
    '/admin/products',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    validateRequest({ body: addGlobalProductSchema }),
    menuController.createAdminProduct,
);

router.get(
    '/admin/categories',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ query: categoriesQuerySchema }),
    menuController.getCategories,
);

router.post(
    '/admin/categories',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ body: createCategorySchema }),
    menuController.createCategory,
);

router.patch(
    '/admin/categories/:categoryId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({
        params: mongoIdParamsSchema('categoryId'),
        body: updateCategorySchema,
    }),
    menuController.updateCategory,
);

router.patch(
    '/admin/categories/:categoryId/toggle',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ params: mongoIdParamsSchema('categoryId') }),
    menuController.toggleCategoryStatus,
);

router.patch(
    '/admin/products/:menuItemId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    validateRequest({
        params: mongoIdParamsSchema('menuItemId'),
        body: updateGlobalProductSchema,
    }),
    menuController.updateAdminProduct,
);

router.patch(
    '/admin/products/:menuItemId/toggle',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ params: mongoIdParamsSchema('menuItemId') }),
    menuController.toggleAdminProductStatus,
);

router.get(
    '/admin/products/:menuItemId/branches',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({
        params: mongoIdParamsSchema('menuItemId'),
        query: adminProductBranchesQuerySchema,
    }),
    menuController.getAdminProductBranches,
);

router.patch(
    '/admin/products/:menuItemId/branches/:restaurantId/toggle',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ params: mongoIdParamsSchema(['menuItemId', 'restaurantId']) }),
    menuController.toggleAdminProductBranchOverride,
);

router.post(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.MENU_CREATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    validateRequest({ body: addMenuSchema }),
    menuController.addMenuItem,
);

router.get(
    '/:menuItemId',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ params: mongoIdParamsSchema('menuItemId') }),
    menuController.getMenuItem,
);

router.get(
    '/restaurant/:restaurantId',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({
        params: mongoIdParamsSchema('restaurantId'),
        query: strictPaginationQuerySchema,
    }),
    menuController.getMenu,
);

router.patch(
    '/:menuItemId',
    checkCurrentUser,
    auth(PERMISSIONS.MENU_UPDATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    multerUpload.single('image'),
    validateRequest({
        params: mongoIdParamsSchema('menuItemId'),
        body: updateMenuSchema,
    }),
    menuController.editMenuItem,
);

router.patch(
    '/close-open/:menuItemId',
    checkCurrentUser,
    auth(PERMISSIONS.MENU_TOGGLE_STATUS),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ params: mongoIdParamsSchema('menuItemId') }),
    menuController.closeOpenMenuItem,
);

export { router as menuRoutes };
