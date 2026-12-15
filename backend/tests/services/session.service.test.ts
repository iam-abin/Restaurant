import 'reflect-metadata';
import { parseDeviceName, SessionService } from '../../src/services/session.service';
import {
    ALL_PERMISSIONS,
    DEFAULT_ROLE_PERMISSIONS,
    MAX_ACTIVE_SESSIONS_PER_USER,
    PERMISSIONS,
} from '../../src/constants';
import { ForbiddenError, NotFoundError } from '../../src/errors';
import { UserRole } from '../../src/types';

describe('SessionService (max 2 devices enforcement & session management)', () => {
    const createMocks = () => {
        const sessionRepository = {
            createSession: jest.fn().mockResolvedValue({}),
            findActiveByUser: jest.fn(),
            findActiveBySessionId: jest.fn(),
            findActiveByUserAndSessionId: jest.fn(),
            touchSession: jest.fn().mockResolvedValue(undefined),
            revokeBySessionId: jest.fn().mockResolvedValue(true),
            revokeAllForUser: jest.fn(),
        };
        const userRepository = {
            findUserById: jest.fn(),
        };
        const companyUserRepository = {
            findById: jest.fn(),
        };
        const service = new SessionService(
            sessionRepository as never,
            userRepository as never,
            companyUserRepository as never,
        );
        return { service, sessionRepository, userRepository, companyUserRepository };
    };

    test('configures MAX_ACTIVE_SESSIONS_PER_USER to 2 and keeps session permissions superAdmin-only', () => {
        expect(MAX_ACTIVE_SESSIONS_PER_USER).toBe(2);
        expect(ALL_PERMISSIONS).toContain(PERMISSIONS.SESSION_READ);
        expect(ALL_PERMISSIONS).toContain(PERMISSIONS.SESSION_REVOKE);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.SUPER_ADMIN]).toContain(PERMISSIONS.SESSION_READ);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.SUPER_ADMIN]).toContain(PERMISSIONS.SESSION_REVOKE);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.ADMIN]).not.toContain(PERMISSIONS.SESSION_READ);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.ADMIN]).not.toContain(PERMISSIONS.SESSION_REVOKE);
    });

    test('parseDeviceName parses browser and OS cleanly', () => {
        expect(
            parseDeviceName(
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36',
            ),
        ).toBe('Chrome on Windows');
        expect(
            parseDeviceName(
                'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
            ),
        ).toBe('Safari on iOS');
        expect(parseDeviceName('PostmanRuntime/7.36.0')).toBe('API Client');
    });

    test('blocks login when user already has 2 active sessions on different devices', async () => {
        const { service, sessionRepository } = createMocks();
        sessionRepository.findActiveByUser.mockResolvedValue([
            { sessionId: 'sess-1', deviceId: 'dev-1' },
            { sessionId: 'sess-2', deviceId: 'dev-2' },
        ]);

        await expect(
            service.createSessionForLogin({
                userId: 'user-1',
                userType: 'customer',
                role: UserRole.USER,
                meta: { deviceId: 'dev-3', userAgent: 'Firefox', ipAddress: '10.0.0.3' },
            }),
        ).rejects.toThrow(ForbiddenError);

        expect(sessionRepository.createSession).not.toHaveBeenCalled();
    });

    test('rotates existing session when same deviceId logs in again even with 2 active devices', async () => {
        const { service, sessionRepository } = createMocks();
        sessionRepository.findActiveByUser.mockResolvedValue([
            { sessionId: 'sess-1', deviceId: 'dev-1' },
            { sessionId: 'sess-2', deviceId: 'dev-2' },
        ]);

        const created = await service.createSessionForLogin({
            userId: 'user-1',
            userType: 'company',
            role: UserRole.BRANCH_ADMIN,
            meta: { deviceId: 'dev-1', userAgent: 'Chrome', ipAddress: '10.0.0.1' },
        });

        expect(sessionRepository.revokeBySessionId).toHaveBeenCalledWith('sess-1');
        expect(sessionRepository.createSession).toHaveBeenCalledTimes(1);
        expect(created.deviceId).toBe('dev-1');
        expect(created.sessionId).toBeTruthy();
        expect(created.sessionId).not.toBe('sess-1');
    });

    test('validateActiveSession checks MongoDB when Redis is unavailable and rejects missing sessions', async () => {
        const { service, sessionRepository } = createMocks();
        sessionRepository.findActiveBySessionId
            .mockResolvedValueOnce({ sessionId: 'sess-1', expiresAt: new Date(Date.now() + 60000) })
            .mockResolvedValueOnce(null);

        expect(await service.validateActiveSession('sess-1')).toBe(true);
        expect(await service.validateActiveSession('revoked-sess')).toBe(false);
        expect(await service.validateActiveSession(undefined)).toBe(false);
    });

    test('revokeUserSession revokes owned session and throws NotFoundError for unknown session', async () => {
        const { service, sessionRepository } = createMocks();
        sessionRepository.findActiveByUserAndSessionId
            .mockResolvedValueOnce({ sessionId: 'sess-2' })
            .mockResolvedValueOnce(null);

        await service.revokeUserSession('user-1', 'customer', 'sess-2');
        expect(sessionRepository.revokeBySessionId).toHaveBeenCalledWith('sess-2');

        await expect(service.revokeUserSession('user-1', 'customer', 'missing')).rejects.toThrow(
            NotFoundError,
        );
    });

    test('revokeAllUserSessions revokes all active sessions for the user', async () => {
        const { service, sessionRepository } = createMocks();
        sessionRepository.revokeAllForUser.mockResolvedValue(['sess-1', 'sess-2']);

        const count = await service.revokeAllUserSessions('admin-1', 'company');

        expect(sessionRepository.revokeAllForUser).toHaveBeenCalledWith('admin-1', 'company');
        expect(count).toBe(2);
    });

    test('Super Admin target-session helpers resolve both company and customer users and revoke single/all sessions', async () => {
        const { service, sessionRepository, userRepository, companyUserRepository } = createMocks();

        companyUserRepository.findById.mockResolvedValueOnce({
            _id: 'comp-1',
            name: 'Branch Admin',
            email: 'ba@restro.com',
            role: UserRole.BRANCH_ADMIN,
        });
        sessionRepository.findActiveByUser.mockResolvedValueOnce([
            {
                sessionId: 'sess-c1',
                deviceId: 'dev-1',
                deviceName: 'Chrome on Windows',
                lastActiveAt: new Date(),
                createdAt: new Date(),
                expiresAt: new Date(Date.now() + 60000),
            },
        ]);

        const listed = await service.listTargetUserSessions('comp-1');
        expect(listed.targetUser.userType).toBe('company');
        expect(listed.sessions).toHaveLength(1);

        companyUserRepository.findById.mockResolvedValueOnce(null);
        userRepository.findUserById.mockResolvedValueOnce({
            _id: 'cust-1',
            name: 'Customer One',
            email: 'cust@example.com',
            role: UserRole.USER,
        });
        sessionRepository.findActiveByUserAndSessionId.mockResolvedValueOnce({ sessionId: 'sess-u1' });

        await service.revokeTargetUserSession('cust-1', 'sess-u1');
        expect(sessionRepository.revokeBySessionId).toHaveBeenCalledWith('sess-u1');

        companyUserRepository.findById.mockResolvedValueOnce(null);
        userRepository.findUserById.mockResolvedValueOnce({
            _id: 'cust-1',
            name: 'Customer One',
            email: 'cust@example.com',
            role: UserRole.USER,
        });
        sessionRepository.revokeAllForUser.mockResolvedValueOnce(['sess-u1', 'sess-u2']);

        const revokedAll = await service.revokeAllTargetUserSessions('cust-1');
        expect(revokedAll.revokedCount).toBe(2);

        companyUserRepository.findById.mockResolvedValueOnce(null);
        userRepository.findUserById.mockResolvedValueOnce(null);
        await expect(service.listTargetUserSessions('missing-id')).rejects.toThrow(NotFoundError);
    });
});
