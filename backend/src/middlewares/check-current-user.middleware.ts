import { container } from 'tsyringe';
import { Request, Response, NextFunction } from 'express';
import { AUTH_CACHE_TTL_SECONDS } from '../constants';
import { ForbiddenError, NotAuthorizedError, NotFoundError } from '../errors';
import { buildAuthCacheKey, getCachedJson, setCachedJson } from '../helpers/cache.helper';
import { verifyJwtAccessToken } from '../utils';
import { CompanyUserRepository, UserRepository } from '../database/repositories';
import { SessionService } from '../services';
import { AuthSubjectType, COMPANY_USER_ROLES, CompanyRole, IJwtPayload, UserRole } from '../types';
import { ICompanyUserDocument, IUserDocument } from '../database/models';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';

// Extend Express's Request interface globally
declare global {
    namespace Express {
        interface Request {
            currentUser: IJwtPayload;
        }
    }
}

interface ICachedAuthAccount {
    name: string;
    email: string;
    role?: string;
    isVerified: boolean;
    isBlocked: boolean;
    branchId?: string;
}

const userRepository = container.resolve(UserRepository);
const companyUserRepository = container.resolve(CompanyUserRepository);
const sessionService = container.resolve(SessionService);

const getAuthAccount = async (
    userId: string,
    userType: AuthSubjectType,
): Promise<ICachedAuthAccount | null> => {
    const cacheKey = buildAuthCacheKey(userType, userId);
    const cachedAccount = await getCachedJson<ICachedAuthAccount>(cacheKey);
    if (cachedAccount) return cachedAccount;

    const account: IUserDocument | ICompanyUserDocument | null =
        userType === 'company'
            ? await companyUserRepository.findById(userId)
            : await userRepository.findUserById(userId);
    if (!account) return null;

    const rawBranchId = 'branchId' in account && account.branchId ? account.branchId : undefined;
    const authAccount: ICachedAuthAccount = {
        name: account.name,
        email: account.email,
        role: account.role,
        isVerified: Boolean(account.isVerified),
        isBlocked: Boolean(account.isBlocked),
        ...(rawBranchId
            ? { branchId: typeof rawBranchId === 'string' ? rawBranchId : rawBranchId.toString() }
            : {}),
    };

    await setCachedJson(cacheKey, authAccount, AUTH_CACHE_TTL_SECONDS);
    return authAccount;
};

// Middleware to get current user from token and assign it to req.currentUser
export const checkCurrentUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const jwtAccessToken: string = req.cookies?.jwtAccessToken;
        if (!jwtAccessToken) return next();

        const payload: IJwtPayload = verifyJwtAccessToken(jwtAccessToken);
        const isSessionActive = await sessionService.validateActiveSession(payload.sessionId);
        if (!isSessionActive) {
            throw new NotAuthorizedError('Session has expired or been logged out. Please sign in again.');
        }

        const userType: AuthSubjectType =
            payload.userType === 'company' || COMPANY_USER_ROLES.includes(payload.role as CompanyRole)
                ? 'company'
                : 'customer';

        const account = await getAuthAccount(payload.userId, userType);

        if (!account) throw new NotFoundError('User Not found');
        if (!account.isVerified) throw new ForbiddenError('Your are not verified');
        if (account.isBlocked) throw new ForbiddenError('You are a blocked user');

        let impersonatedBy = payload.impersonatedBy;
        if (impersonatedBy) {
            const actorAccount = await getAuthAccount(impersonatedBy.userId, 'company');
            if (
                !actorAccount ||
                !actorAccount.isVerified ||
                actorAccount.isBlocked ||
                actorAccount.role !== UserRole.SUPER_ADMIN
            ) {
                throw new NotAuthorizedError('Impersonation session is no longer valid');
            }
            impersonatedBy = {
                ...impersonatedBy,
                role: actorAccount.role,
                userName: actorAccount.name,
                userEmail: actorAccount.email,
            };
        }

        req.currentUser = {
            ...payload,
            userType,
            userName: account.name,
            userEmail: account.email,
            ...(impersonatedBy ? { impersonatedBy } : {}),
            ...(account.branchId ? { branchId: account.branchId } : {}),
        };

        next();
    } catch (error: unknown) {
        // Handle specific JWT errors
        if (error instanceof TokenExpiredError) throw new NotAuthorizedError('Token has expired');
        if (error instanceof JsonWebTokenError) throw new NotAuthorizedError('Invalid token');

        next(error);
    }
};
