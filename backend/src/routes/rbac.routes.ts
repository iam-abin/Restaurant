import express, { Router } from 'express';
import { container } from 'tsyringe';
import { PERMISSIONS } from '../constants';
import { RbacController } from '../controllers';
import { auth, checkCurrentUser, rateLimiter, validateRequest } from '../middlewares';
import {
    createCompanyUserSchema,
    getCompanyUsersQuerySchema,
    mongoIdParamsSchema,
    rbacUsersQuerySchema,
    removeUserPermissionSchema,
    resetRolePermissionsSchema,
    rolePermissionSchema,
    setUserPermissionSchema,
    updateCompanyUserPasswordSchema,
} from '../validations';

const rbacController = container.resolve(RbacController);
const router: Router = express.Router();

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
    validateRequest({ body: rolePermissionSchema }),
    rbacController.assignPermission,
);

router.delete(
    '/role-permissions',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ body: rolePermissionSchema }),
    rbacController.removePermission,
);

router.post(
    '/role-permissions/reset',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ body: resetRolePermissionsSchema }),
    rbacController.resetRolePermissions,
);

router.get(
    '/users',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ query: rbacUsersQuerySchema }),
    rbacController.getUsers,
);

router.get(
    '/user-permissions/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ params: mongoIdParamsSchema('userId') }),
    rbacController.getUserPermissions,
);

router.put(
    '/user-permissions/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({
        params: mongoIdParamsSchema('userId'),
        body: setUserPermissionSchema,
    }),
    rbacController.setUserPermission,
);

router.delete(
    '/user-permissions/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({
        params: mongoIdParamsSchema('userId'),
        body: removeUserPermissionSchema,
    }),
    rbacController.removeUserPermission,
);

router.get(
    '/company-users',
    checkCurrentUser,
    auth([PERMISSIONS.ADMIN_READ, PERMISSIONS.BRANCH_ADMIN_READ, PERMISSIONS.BRANCH_EXECUTIVE_READ], {
        mode: 'any',
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ query: getCompanyUsersQuerySchema }),
    rbacController.getCompanyUsers,
);

router.post(
    '/company-users',
    checkCurrentUser,
    auth([PERMISSIONS.ADMIN_CREATE, PERMISSIONS.BRANCH_ADMIN_CREATE, PERMISSIONS.BRANCH_EXECUTIVE_CREATE], {
        mode: 'any',
    }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ body: createCompanyUserSchema }),
    rbacController.createCompanyUser,
);

router.patch(
    '/company-users/:userId/password',
    checkCurrentUser,
    auth(PERMISSIONS.RBAC_MANAGE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({
        params: mongoIdParamsSchema('userId'),
        body: updateCompanyUserPasswordSchema,
    }),
    rbacController.updateCompanyUserPassword,
);

export { router as rbacRoutes };
