import 'reflect-metadata';
import { EventLogService } from '../../src/services/event-log.service';
import { UserService } from '../../src/services/auth.service';
import { BadRequestError, ForbiddenError, NotAuthorizedError, NotFoundError } from '../../src/errors';
import { UserRole } from '../../src/types';
import { verifyJwtAccessToken, verifyJwtRefreshToken } from '../../src/utils';

jest.mock('../../src/config/app-config', () => ({
    appConfig: {
        NODE_ENVIRONMENT: 'test',
        JWT_ACCESS_SECRET: 'test-access-secret',
        JWT_REFRESH_SECRET: 'test-refresh-secret',
        JWT_ACCESS_EXPIRY_TIME: '15m',
        JWT_REFRESH_EXPIRY_TIME: '7d',
        COOKIE_JWT_ACCESS_EXPIRY_TIME: 900000,
        COOKIE_JWT_REFRESH_EXPIRY_TIME: 604800000,
    },
}));

describe('SuperAdmin Impersonation & Activity Logs', () => {
    const superAdminId = '507f1f77bcf86cd799439011';
    const targetAdminId = '507f1f77bcf86cd799439022';
    const branchAdminId = '507f1f77bcf86cd799439033';

    const createService = () => {
        const userRepository = {
            findUserById: jest.fn(),
        };
        const companyUserRepository = {
            findById: jest.fn(),
        };
        const sessionService = {
            issueSessionRefreshTokenUpdate: jest.fn(async (sid: string, build: (s: string) => string) => ({
                refreshToken: build(sid),
                expiresAt: new Date(Date.now() + 600000),
            })),
            rotateSessionRefreshToken: jest.fn(async (params) => ({
                refreshToken: params.buildRefreshToken(params.sessionId),
                expiresAt: new Date(Date.now() + 600000),
            })),
            revokeSessionById: jest.fn().mockResolvedValue(undefined),
            revokeAllUserSessions: jest.fn().mockResolvedValue(1),
        };

        const service = new UserService(
            userRepository as never,
            companyUserRepository as never,
            {} as never,
            {} as never,
            {} as never,
            {} as never,
            sessionService as never,
        );

        return { service, companyUserRepository, sessionService };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('impersonateCompanyUser validates role, self, blocked, and superAdmin targets before issuing tokens', async () => {
        const { service, companyUserRepository } = createService();

        await expect(
            service.impersonateCompanyUser(
                { userId: targetAdminId, role: UserRole.ADMIN, sessionId: 'sess-1' },
                branchAdminId,
            ),
        ).rejects.toThrow(ForbiddenError);

        await expect(
            service.impersonateCompanyUser(
                {
                    userId: targetAdminId,
                    role: UserRole.SUPER_ADMIN,
                    sessionId: 'sess-1',
                    impersonatedBy: { userId: superAdminId, role: UserRole.SUPER_ADMIN, sessionId: 'sess-1' },
                },
                branchAdminId,
            ),
        ).rejects.toThrow(ForbiddenError);

        await expect(
            service.impersonateCompanyUser(
                { userId: superAdminId, role: UserRole.SUPER_ADMIN, sessionId: 'sess-1' },
                superAdminId,
            ),
        ).rejects.toThrow(BadRequestError);

        companyUserRepository.findById
            .mockResolvedValueOnce({ _id: superAdminId })
            .mockResolvedValueOnce(null);
        await expect(
            service.impersonateCompanyUser(
                { userId: superAdminId, role: UserRole.SUPER_ADMIN, sessionId: 'sess-1' },
                branchAdminId,
            ),
        ).rejects.toThrow(NotFoundError);

        companyUserRepository.findById
            .mockResolvedValueOnce({ _id: superAdminId })
            .mockResolvedValueOnce({
                _id: 'other-sa',
                role: UserRole.SUPER_ADMIN,
                isVerified: true,
                isBlocked: false,
            });
        await expect(
            service.impersonateCompanyUser(
                { userId: superAdminId, role: UserRole.SUPER_ADMIN, sessionId: 'sess-1' },
                'other-sa',
            ),
        ).rejects.toThrow(/superAdmin/i);

        companyUserRepository.findById
            .mockResolvedValueOnce({ _id: superAdminId })
            .mockResolvedValueOnce({
                _id: branchAdminId,
                role: UserRole.BRANCH_ADMIN,
                isVerified: true,
                isBlocked: true,
            });
        await expect(
            service.impersonateCompanyUser(
                { userId: superAdminId, role: UserRole.SUPER_ADMIN, sessionId: 'sess-1' },
                branchAdminId,
            ),
        ).rejects.toThrow(/blocked/i);
    });

    test('impersonateCompanyUser, jwtRefresh, and stopImpersonation round-trip impersonation context safely', async () => {
        const { service, companyUserRepository, sessionService } = createService();

        const superAdminDoc = {
            _id: superAdminId,
            name: 'Root SuperAdmin',
            email: 'super@restro.com',
            role: UserRole.SUPER_ADMIN,
            isVerified: true,
            isBlocked: false,
        };
        const branchAdminDoc = {
            _id: branchAdminId,
            name: 'Branch Manager',
            email: 'branch@restro.com',
            role: UserRole.BRANCH_ADMIN,
            branchId: 'branch-1',
            isVerified: true,
            isBlocked: false,
        };

        // 1. Start impersonation
        companyUserRepository.findById
            .mockResolvedValueOnce(superAdminDoc)
            .mockResolvedValueOnce(branchAdminDoc);

        const impersonated = await service.impersonateCompanyUser(
            { userId: superAdminId, role: UserRole.SUPER_ADMIN, sessionId: 'sess-sa-1' },
            branchAdminId,
        );

        expect(impersonated.user.role).toBe(UserRole.BRANCH_ADMIN);
        expect(impersonated.user.impersonatedBy).toEqual({
            userId: superAdminId,
            name: 'Root SuperAdmin',
            email: 'super@restro.com',
            role: UserRole.SUPER_ADMIN,
        });

        const accessPayload = verifyJwtAccessToken(impersonated.jwtAccessToken);
        const refreshPayload = verifyJwtRefreshToken(impersonated.jwtRefreshToken);
        expect(accessPayload.userId).toBe(branchAdminId);
        expect(accessPayload.sessionId).toBe('sess-sa-1');
        expect(accessPayload.impersonatedBy?.userId).toBe(superAdminId);
        expect(refreshPayload.impersonatedBy?.userId).toBe(superAdminId);

        // 2. Refresh while impersonating preserves impersonatedBy
        companyUserRepository.findById
            .mockResolvedValueOnce(branchAdminDoc)
            .mockResolvedValueOnce(superAdminDoc);
        const refreshed = await service.jwtRefresh(impersonated.jwtRefreshToken);
        const refreshedAccess = verifyJwtAccessToken(refreshed.jwtAccessToken);
        expect(refreshedAccess.userId).toBe(branchAdminId);
        expect(refreshedAccess.impersonatedBy?.userId).toBe(superAdminId);

        // 3. Switch back restores original SuperAdmin without impersonatedBy
        companyUserRepository.findById
            .mockResolvedValueOnce(superAdminDoc)
            .mockResolvedValueOnce(branchAdminDoc);
        const restored = await service.stopImpersonation(refreshedAccess);
        expect(restored.user.role).toBe(UserRole.SUPER_ADMIN);
        expect(restored.user.impersonatedBy).toBeUndefined();
        expect(restored.impersonatedTarget).toEqual({
            userId: branchAdminId,
            name: 'Branch Manager',
            email: 'branch@restro.com',
            role: UserRole.BRANCH_ADMIN,
            branchId: 'branch-1',
        });
        const restoredAccess = verifyJwtAccessToken(restored.jwtAccessToken);
        expect(restoredAccess.userId).toBe(superAdminId);
        expect(restoredAccess.impersonatedBy).toBeUndefined();
        expect(sessionService.issueSessionRefreshTokenUpdate).toHaveBeenCalledTimes(2);
    });

    test('jwtRefresh revokes impersonated session if original SuperAdmin is blocked', async () => {
        const { service, companyUserRepository, sessionService } = createService();
        const superAdminDoc = {
            _id: superAdminId,
            name: 'Root SuperAdmin',
            email: 'super@restro.com',
            role: UserRole.SUPER_ADMIN,
            isVerified: true,
            isBlocked: false,
        };
        const branchAdminDoc = {
            _id: branchAdminId,
            name: 'Branch Manager',
            email: 'branch@restro.com',
            role: UserRole.BRANCH_ADMIN,
            isVerified: true,
            isBlocked: false,
        };

        companyUserRepository.findById
            .mockResolvedValueOnce(superAdminDoc)
            .mockResolvedValueOnce(branchAdminDoc);
        const impersonated = await service.impersonateCompanyUser(
            { userId: superAdminId, role: UserRole.SUPER_ADMIN, sessionId: 'sess-sa-2' },
            branchAdminId,
        );

        companyUserRepository.findById
            .mockResolvedValueOnce(branchAdminDoc)
            .mockResolvedValueOnce({ ...superAdminDoc, isBlocked: true });
        await expect(service.jwtRefresh(impersonated.jwtRefreshToken)).rejects.toThrow(NotAuthorizedError);
        expect(sessionService.revokeSessionById).toHaveBeenCalledWith('sess-sa-2');
    });

    test('EventLogService.recordHttpAction includes impersonatedBy metadata and description tag', async () => {
        const eventLogRepository = { createEventLog: jest.fn().mockResolvedValue({}) };
        const eventLogService = new EventLogService(eventLogRepository as never);

        await eventLogService.recordHttpAction({
            userId: branchAdminId,
            userName: 'Branch Manager',
            userEmail: 'branch@restro.com',
            userRole: UserRole.BRANCH_ADMIN,
            method: 'PATCH',
            path: '/api/v1/menu/close-open/menu-1',
            statusCode: 200,
            outcome: 'success',
            responseBody: { data: { name: 'Burger', isClosed: true } },
            impersonatedBy: {
                userId: superAdminId,
                role: UserRole.SUPER_ADMIN,
                sessionId: 'sess-sa-1',
                userName: 'Root SuperAdmin',
                userEmail: 'super@restro.com',
            },
        });

        expect(eventLogRepository.createEventLog).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: branchAdminId,
                userRole: UserRole.BRANCH_ADMIN,
                description: expect.stringContaining('[Impersonated by Root SuperAdmin]'),
                metadata: expect.objectContaining({
                    impersonatedBy: {
                        userId: superAdminId,
                        userName: 'Root SuperAdmin',
                        userEmail: 'super@restro.com',
                        role: UserRole.SUPER_ADMIN,
                    },
                }),
            }),
        );
    });
});
