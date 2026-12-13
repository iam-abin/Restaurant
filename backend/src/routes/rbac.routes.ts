import express, { Router } from 'express';
import { body, query } from 'express-validator';
import { container } from 'tsyringe';
import { PERMISSIONS } from '../constants';
import { RbacController } from '../controllers';
import { auth, checkCurrentUser, rateLimiter, validateRequest } from '../middlewares';
import { UserRole } from '../types';
import { mongoIdParamsValidator } from '../utils';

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

const removeUserPermissionBodyValidator = [permissionNameValidator];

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
    removeUserPermissionBodyValidator,
    validateRequest,
    rbacController.removeUserPermission,
);

export { router as rbacRoutes };
