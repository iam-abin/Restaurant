import 'reflect-metadata';
import { NextFunction, Request, Response } from 'express';
import { ForbiddenError, NotAuthorizedError } from '../../src/errors';
import { createAuthMiddleware } from '../../src/middlewares/auth.middleware';
import { RbacService } from '../../src/services/rbac.service';
import { UserRole } from '../../src/types';

describe('Permission-based auth middleware', () => {
    const createReqResNext = (userId?: string, role?: UserRole) => {
        const req = {
            currentUser: userId && role ? { userId, role } : undefined,
        } as unknown as Request;
        const res = {} as Response;
        const next = jest.fn() as NextFunction;
        return { req, res, next };
    };

    test('passes NotAuthorizedError to next when req.currentUser is missing', async () => {
        const mockRbacService = { hasPermissions: jest.fn() } as unknown as RbacService;
        const authMiddleware = createAuthMiddleware(mockRbacService);
        const { req, res, next } = createReqResNext(undefined, undefined);

        await authMiddleware('cart:create')(req, res, next);

        expect(mockRbacService.hasPermissions).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledWith(expect.any(NotAuthorizedError));
    });

    test('passes userId and role to rbacService.hasPermissions and allows when true', async () => {
        const mockRbacService = {
            hasPermissions: jest.fn().mockResolvedValue(true),
        } as unknown as RbacService;
        const authMiddleware = createAuthMiddleware(mockRbacService);
        const { req, res, next } = createReqResNext('exec-1', UserRole.BRANCH_EXECUTIVE);

        await authMiddleware('order:update_status')(req, res, next);

        expect(mockRbacService.hasPermissions).toHaveBeenCalledWith(
            { userId: 'exec-1', role: UserRole.BRANCH_EXECUTIVE },
            ['order:update_status'],
            'all',
        );
        expect(next).toHaveBeenCalledWith();
    });

    test('passes ForbiddenError to next when userId/role lacks required permission', async () => {
        const mockRbacService = {
            hasPermissions: jest.fn().mockResolvedValue(false),
        } as unknown as RbacService;
        const authMiddleware = createAuthMiddleware(mockRbacService);
        const { req, res, next } = createReqResNext('admin-1', UserRole.ADMIN);

        await authMiddleware('admin:create')(req, res, next);

        expect(mockRbacService.hasPermissions).toHaveBeenCalledWith(
            { userId: 'admin-1', role: UserRole.ADMIN },
            ['admin:create'],
            'all',
        );
        expect(next).toHaveBeenCalledWith(expect.any(ForbiddenError));
    });
});
