import express, { Router } from 'express';
import { body, query } from 'express-validator';
import { container } from 'tsyringe';
import { PERMISSIONS } from '../constants';
import { RbacController } from '../controllers';
import { auth, checkCurrentUser, rateLimiter, validateRequest } from '../middlewares';
import { COMPANY_USER_ROLES, UserRole } from '../types';
import { mongoIdParamsValidator, paginationValidator } from '../utils';

const rbacController = container.resolve(RbacController);
const router: Router = express.Router();

const permissionNameValidator = body('permissionName')
    .notEmpty()
    .withMessage('permissionName is required')
    .isString()
    .trim()
    .toLowerCase()
    .matches(/^[a-z_]+(:[a-z_]+)+$/)
    .withMessage('permissionName must follow colon-separated format (e.g., resource:action)');

const rolePermissionBodyValidator = [
    body('roleName').notEmpty().withMessage('roleName is required').isString().trim(),
    permissionNameValidator,
];

const setUserPermissionBodyValidator = [
    permissionNameValidator,
    body('effect')
        .notEmpty()
        .withMessage('effect is required')
        .isIn(['allow', 'deny'])
        .withMessage('effect must be allow or deny'),
];

const createCompanyUserBodyValidator = [
    body('name').notEmpty().withMessage('name is required').isString().trim().isLength({ min: 1, max: 50 }),
    body('email').notEmpty().withMessage('email is required').isEmail().toLowerCase().trim(),
    body('password').notEmpty().withMessage('password is required').isString().isLength({ min: 4, max: 50 }),
    body('phone').optional().isNumeric().isLength({ min: 10, max: 10 }).toInt(),
    body('role')
        .notEmpty()
        .withMessage('role is required')
        .isIn(COMPANY_USER_ROLES.filter((r) => r !== UserRole.SUPER_ADMIN))
        .withMessage('Invalid company user role'),
    body('branchId').optional().isMongoId().withMessage('branchId must be a valid Mongo ID'),
];

const usersSearchValidator = [
    query('search').optional().isString().trim(),
    query('role')
        .optional()
        .isString()
        .trim()
        .isIn(Object.values(UserRole))
        .withMessage(`role must be one of ${Object.values(UserRole).join(', ')}`),
];

router.get(
    '/my-permissions',
    checkCurrentUser,
    auth([]),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    rbacController.getMyPermissions,
);

router.get(
    '/roles',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    rbacController.getRolesWithPermissions,
);

router.get(
    '/permissions',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    rbacController.getPermissions,
);

router.post(
    '/role-permissions',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    rolePermissionBodyValidator,
    validateRequest,
    rbacController.assignPermission,
);

router.delete(
    '/role-permissions',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    rolePermissionBodyValidator,
    validateRequest,
    rbacController.removePermission,
);

router.get(
    '/users',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    usersSearchValidator,
    validateRequest,
    rbacController.getUsers,
);

router.get(
    '/user-permissions/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    mongoIdParamsValidator('userId'),
    validateRequest,
    rbacController.getUserPermissions,
);

router.put(
    '/user-permissions/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    mongoIdParamsValidator('userId'),
    setUserPermissionBodyValidator,
    validateRequest,
    rbacController.setUserPermission,
);

router.delete(
    '/user-permissions/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    mongoIdParamsValidator('userId'),
    [permissionNameValidator],
    validateRequest,
    rbacController.removeUserPermission,
);

router.get(
    '/company-users',
    checkCurrentUser,
    auth([PERMISSIONS.ADMIN_READ, PERMISSIONS.BRANCH_ADMIN_READ, PERMISSIONS.BRANCH_EXECUTIVE_READ], {
        mode: 'any',
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    [
        ...usersSearchValidator,
        ...paginationValidator,
        query('branchId').optional().isMongoId().withMessage('branchId must be a valid Mongo ID'),
    ],
    validateRequest,
    rbacController.getCompanyUsers,
);

router.post(
    '/company-users',
    checkCurrentUser,
    auth([PERMISSIONS.ADMIN_CREATE, PERMISSIONS.BRANCH_ADMIN_CREATE, PERMISSIONS.BRANCH_EXECUTIVE_CREATE], {
        mode: 'any',
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    createCompanyUserBodyValidator,
    validateRequest,
    rbacController.createCompanyUser,
);

export { router as rbacRoutes };
