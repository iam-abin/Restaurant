import { Request, Response, NextFunction } from 'express';
import { container } from 'tsyringe';
import { ForbiddenError, NotAuthorizedError } from '../errors';
import { RbacService } from '../services';

export interface AuthMiddlewareOptions {
    mode?: 'all' | 'any';
}

/**
 * Factory creating a DB-backed RBAC middleware checking userId-level permissions first,
 * falling back to role-level permissions in MongoDB.
 */
export const createAuthMiddleware = (rbacService: RbacService) => {
    return (requiredPermissions: string | string[], options: AuthMiddlewareOptions = {}) => {
        return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
            try {
                if (!req.currentUser) throw new NotAuthorizedError('Cannot access protected route');

                const permissions: string[] = Array.isArray(requiredPermissions)
                    ? requiredPermissions
                    : [requiredPermissions];

                const hasAccess = await rbacService.hasPermissions(
                    {
                        userId: req.currentUser.userId,
                        role: req.currentUser.role,
                    },
                    permissions,
                    options.mode ?? 'all',
                );

                if (!hasAccess) {
                    throw new ForbiddenError('You have no permission to access this route');
                }

                next();
            } catch (error: unknown) {
                next(error as Error);
            }
        };
    };
};

const rbacService = container.resolve(RbacService);

// DB-backed permission RBAC middleware (userId-level override -> role-level fallback)
export const auth = createAuthMiddleware(rbacService);
