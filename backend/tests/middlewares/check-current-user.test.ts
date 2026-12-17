import 'reflect-metadata';
import { NextFunction, Request, Response } from 'express';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { CompanyUserRepository, UserRepository } from '../../src/database/repositories';
import { ForbiddenError, NotAuthorizedError, NotFoundError } from '../../src/errors';
import { SessionService } from '../../src/services';
import { UserRole } from '../../src/types';
import { verifyJwtAccessToken } from '../../src/utils';

const mockUserRepo = {
    findUserById: jest.fn(),
};
const mockCompanyRepo = {
    findById: jest.fn(),
};
const mockSessionService = {
    validateActiveSession: jest.fn(),
};

jest.mock('tsyringe', () => {
    const actual = jest.requireActual('tsyringe');
    return {
        ...actual,
        container: {
            resolve: jest.fn((token: unknown) => {
                if (token === UserRepository) return mockUserRepo;
                if (token === CompanyUserRepository) return mockCompanyRepo;
                if (token === SessionService) return mockSessionService;
                return {};
            }),
        },
    };
});

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        verifyJwtAccessToken: jest.fn(),
    };
});

import { checkCurrentUser } from '../../src/middlewares/check-current-user.middleware';

describe('checkCurrentUser middleware', () => {
    const createReqRes = (jwtAccessToken?: string) => {
        const req = {
            cookies: jwtAccessToken ? { jwtAccessToken } : {},
        } as unknown as Request;
        const res = {} as Response;
        const next = jest.fn() as NextFunction;
        return { req, res, next };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('calls next() without setting currentUser when cookie is absent', async () => {
        const { req, res, next } = createReqRes();
        await checkCurrentUser(req, res, next);
        expect(next).toHaveBeenCalledWith();
        expect(req.currentUser).toBeUndefined();
    });

    test('rejects inactive sessions and missing/blocked/unverified accounts', async () => {
        (verifyJwtAccessToken as jest.Mock).mockReturnValueOnce({
            userId: 'u1',
            role: UserRole.USER,
            sessionId: 'sess-1',
        });
        mockSessionService.validateActiveSession.mockResolvedValueOnce(false);
        const r1 = createReqRes('tok');
        await checkCurrentUser(r1.req, r1.res, r1.next);
        expect((r1.next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(NotAuthorizedError);

        (verifyJwtAccessToken as jest.Mock).mockReturnValueOnce({
            userId: 'u1',
            role: UserRole.USER,
            sessionId: 'sess-1',
        });
        mockSessionService.validateActiveSession.mockResolvedValueOnce(true);
        mockUserRepo.findUserById.mockResolvedValueOnce(null);
        const r2 = createReqRes('tok');
        await checkCurrentUser(r2.req, r2.res, r2.next);
        expect((r2.next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(NotFoundError);

        (verifyJwtAccessToken as jest.Mock).mockReturnValueOnce({
            userId: 'u1',
            role: UserRole.USER,
            sessionId: 'sess-1',
        });
        mockSessionService.validateActiveSession.mockResolvedValueOnce(true);
        mockUserRepo.findUserById.mockResolvedValueOnce({ isVerified: true, isBlocked: true });
        const r3 = createReqRes('tok');
        await checkCurrentUser(r3.req, r3.res, r3.next);
        expect((r3.next as jest.Mock).mock.calls[0][0]).toBeInstanceOf(ForbiddenError);
    });

    test('populates req.currentUser including branchId for valid company users', async () => {
        (verifyJwtAccessToken as jest.Mock).mockReturnValueOnce({
            userId: 'staff-1',
            role: UserRole.BRANCH_ADMIN,
            userType: 'company',
            sessionId: 'sess-2',
        });
        mockSessionService.validateActiveSession.mockResolvedValueOnce(true);
        mockCompanyRepo.findById.mockResolvedValueOnce({
            _id: 'staff-1',
            name: 'Manager',
            email: 'mgr@branch.com',
            isVerified: true,
            isBlocked: false,
            branchId: { toString: () => 'branch-9' },
        });

        const { req, res, next } = createReqRes('valid-jwt');
        await checkCurrentUser(req, res, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.currentUser).toMatchObject({
            userId: 'staff-1',
            userType: 'company',
            userName: 'Manager',
            userEmail: 'mgr@branch.com',
            branchId: 'branch-9',
        });
    });

    test('translates JWT expiration and verification errors into NotAuthorizedError', async () => {
        (verifyJwtAccessToken as jest.Mock).mockImplementationOnce(() => {
            throw new TokenExpiredError('jwt expired', new Date());
        });
        const r1 = createReqRes('expired');
        await expect(checkCurrentUser(r1.req, r1.res, r1.next)).rejects.toThrow(NotAuthorizedError);

        (verifyJwtAccessToken as jest.Mock).mockImplementationOnce(() => {
            throw new JsonWebTokenError('invalid signature');
        });
        const r2 = createReqRes('bad');
        await expect(checkCurrentUser(r2.req, r2.res, r2.next)).rejects.toThrow(NotAuthorizedError);
    });
});
