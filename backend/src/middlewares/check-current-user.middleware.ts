import { container } from 'tsyringe';
import { Request, Response, NextFunction } from 'express';
import { ForbiddenError, NotAuthorizedError, NotFoundError } from '../errors';
import { verifyJwtAccessToken } from '../utils';
import { CompanyUserRepository, UserRepository } from '../database/repositories';
import { SessionService } from '../services';
import { COMPANY_USER_ROLES, CompanyRole, IJwtPayload, UserRole } from '../types';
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

const userRepository = container.resolve(UserRepository);
const companyUserRepository = container.resolve(CompanyUserRepository);
const sessionService = container.resolve(SessionService);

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

        const isCompanyUser =
            payload.userType === 'company' || COMPANY_USER_ROLES.includes(payload.role as CompanyRole);

        const account: IUserDocument | ICompanyUserDocument | null = isCompanyUser
            ? await companyUserRepository.findById(payload.userId)
            : await userRepository.findUserById(payload.userId);

        if (!account) throw new NotFoundError('User Not found');
        if (!account.isVerified) throw new ForbiddenError('Your are not verified');
        if (account.isBlocked) throw new ForbiddenError('You are a blocked user');

        let impersonatedBy = payload.impersonatedBy;
        if (impersonatedBy) {
            const actorAccount = await companyUserRepository.findById(impersonatedBy.userId);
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
            userType: isCompanyUser ? 'company' : 'customer',
            userName: account.name,
            userEmail: account.email,
            ...(impersonatedBy ? { impersonatedBy } : {}),
            ...(isCompanyUser && 'branchId' in account && account.branchId
                ? { branchId: account.branchId.toString() }
                : {}),
        };

        next();
    } catch (error: unknown) {
        // Handle specific JWT errors
        if (error instanceof TokenExpiredError) throw new NotAuthorizedError('Token has expired');
        if (error instanceof JsonWebTokenError) throw new NotAuthorizedError('Invalid token');

        next(error);
    }
};
