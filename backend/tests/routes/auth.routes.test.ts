import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error-handler.middleware';
import { TokenType, UserRole } from '../../src/types';
import { createJwtAccessToken } from '../../src/utils';

const mockUserService = {
    signIn: jest.fn(),
    signUp: jest.fn(),
    googleAuth: jest.fn(),
    jwtRefresh: jest.fn(),
    updateBlockStatus: jest.fn(),
    impersonateCompanyUser: jest.fn(),
    stopImpersonation: jest.fn(),
};
const mockRbacService = {
    hasPermissions: jest.fn().mockResolvedValue(true),
    getEffectivePermissionsForAccount: jest.fn(),
};
const mockOtpService = {
    verifyOtp: jest.fn(),
    resendOtp: jest.fn(),
    forgotPassword: jest.fn(),
    verifyResetToken: jest.fn(),
    resetPassword: jest.fn(),
};
const mockEventLogService = {
    recordCompanyEvent: jest.fn().mockResolvedValue(undefined),
};
const mockSessionService = {
    validateActiveSession: jest.fn().mockResolvedValue(true),
    revokeSessionById: jest.fn().mockResolvedValue(undefined),
    listUserSessions: jest.fn().mockResolvedValue({ sessions: [], maxDevices: 2 }),
    revokeUserSession: jest.fn(),
    revokeAllUserSessions: jest.fn().mockResolvedValue(1),
};
const mockUserRepo = {
    findUserById: jest.fn(),
};
const mockCompanyUserRepo = {
    findById: jest.fn(),
};

jest.mock('../../src/config/redis', () => ({
    redisClient: { status: 'wait', on: jest.fn() },
    isRedisReady: () => false,
    connectRedis: jest.fn(),
    disconnectRedis: jest.fn(),
    createBullMqConnection: jest.fn(),
}));

jest.mock('../../src/services', () => {
    const actual = jest.requireActual('../../src/services');
    return {
        ...actual,
        UserService: jest.fn(() => mockUserService),
        OtpService: jest.fn(() => mockOtpService),
        EventLogService: jest.fn(() => mockEventLogService),
        SessionService: jest.fn(() => mockSessionService),
        RbacService: jest.fn(() => mockRbacService),
    };
});

jest.mock('../../src/database/repositories', () => {
    const actual = jest.requireActual('../../src/database/repositories');
    return {
        ...actual,
        UserRepository: jest.fn(() => mockUserRepo),
        CompanyUserRepository: jest.fn(() => mockCompanyUserRepo),
    };
});

import { authRoutes } from '../../src/routes/auth.routes';

const createTestApp = () => {
    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use('/api/v1/auth', authRoutes);
    app.use(errorHandler);
    return app;
};

describe('Auth Routes (Supertest)', () => {
    const app = createTestApp();

    beforeEach(() => {
        jest.clearAllMocks();
        mockSessionService.validateActiveSession.mockResolvedValue(true);
    });

    test('POST /api/v1/auth/signin returns 400 on invalid body and 200 with cookies on valid credentials', async () => {
        const badRes = await request(app).post('/api/v1/auth/signin').send({ email: 'not-email' });
        expect(badRes.status).toBe(400);

        mockUserService.signIn.mockResolvedValueOnce({
            user: {
                _id: 'cust-1',
                name: 'Alice',
                email: 'alice@example.com',
                role: UserRole.USER,
            },
            jwtAccessToken: 'access-jwt',
            jwtRefreshToken: 'refresh-jwt',
            deviceId: 'device-1',
        });

        const okRes = await request(app).post('/api/v1/auth/signin').send({
            email: 'alice-valid@example.com',
            password: 'password123',
            role: UserRole.USER,
        });

        expect(okRes.status).toBe(200);
        expect(okRes.body.success).toBe(true);
        const setCookieHeader = okRes.headers['set-cookie'] as unknown as string[];
        expect(setCookieHeader.some((c) => c.startsWith(`${TokenType.JwtAccessToken}=access-jwt`))).toBe(
            true,
        );
        expect(setCookieHeader.some((c) => c.startsWith(`${TokenType.JwtRefreshToken}=refresh-jwt`))).toBe(
            true,
        );
    });

    test('POST /api/v1/auth/signin enforces IP+Email limit after 3 requests for the same email', async () => {
        mockUserService.signIn.mockResolvedValue({
            user: { _id: 'cust-2', name: 'Bob', email: 'burst@example.com', role: UserRole.USER },
            jwtAccessToken: 'a',
            jwtRefreshToken: 'r',
            deviceId: 'd',
        });

        const payload = { email: 'burst@example.com', password: 'password123', role: UserRole.USER };
        for (let i = 0; i < 3; i++) {
            const res = await request(app).post('/api/v1/auth/signin').send(payload);
            expect(res.status).toBe(200);
        }

        const fourth = await request(app).post('/api/v1/auth/signin').send(payload);
        expect(fourth.status).toBe(429);
        expect(fourth.body.message).toMatch(/Too many login attempts/i);
    });

    test('POST /api/v1/auth/password/forgot validates email, hides user object, and enforces IP+Email limit', async () => {
        mockOtpService.forgotPassword.mockResolvedValue({
            email: 'resetme@example.com',
            otpOrTokenExpiresAt: new Date(),
        });

        for (let i = 0; i < 3; i++) {
            const res = await request(app)
                .post('/api/v1/auth/password/forgot')
                .send({ email: 'resetme@example.com' });
            expect(res.status).toBe(200);
            expect(res.body.data.user).toBeUndefined();
            expect(res.body.data.email).toBe('resetme@example.com');
        }

        const blocked = await request(app)
            .post('/api/v1/auth/password/forgot')
            .send({ email: 'resetme@example.com' });
        expect(blocked.status).toBe(429);
    });

    test('POST /api/v1/auth/password/reset requires valid resetToken and rejects userId-only payloads', async () => {
        const noTokenRes = await request(app).post('/api/v1/auth/password/reset').send({
            userId: '507f1f77bcf86cd799439011',
            password: 'newPassword123',
        });
        expect(noTokenRes.status).toBe(400);
        expect(mockOtpService.resetPassword).not.toHaveBeenCalled();

        const validToken = 'c'.repeat(80);
        mockOtpService.resetPassword.mockResolvedValueOnce({ email: 'user@example.com' });
        const okRes = await request(app).post('/api/v1/auth/password/reset').send({
            resetToken: validToken,
            password: 'newPassword123',
        });
        expect(okRes.status).toBe(200);
        expect(mockOtpService.resetPassword).toHaveBeenCalledWith(validToken, 'newPassword123');
    });

    test('POST /api/v1/auth/signup blocks disposable emails using fakeout and allows normal emails', async () => {
        const blockedRes = await request(app).post('/api/v1/auth/signup').send({
            name: 'Temp User',
            email: 'tempuser@mailinator.com',
            phone: '9876543210',
            password: 'password123',
            role: UserRole.USER,
        });
        expect(blockedRes.status).toBe(400);
        expect(mockUserService.signUp).not.toHaveBeenCalled();

        mockUserService.signUp.mockResolvedValueOnce({
            user: { _id: 'cust-new', name: 'Real User', email: 'realuser@gmail.com', role: UserRole.USER },
            otpOrTokenExpiresAt: new Date(),
        });

        const okRes = await request(app).post('/api/v1/auth/signup').send({
            name: 'Real User',
            email: 'realuser@gmail.com',
            phone: '9876543210',
            password: 'password123',
            role: UserRole.USER,
        });
        expect(okRes.status).toBe(201);
        expect(mockUserService.signUp).toHaveBeenCalledTimes(1);
    });

    test('GET /api/v1/auth/sessions returns 401 without token and 200 with valid session cookie', async () => {
        const unauthRes = await request(app).get('/api/v1/auth/sessions');
        expect(unauthRes.status).toBe(401);

        const token = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439011',
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-valid',
        });
        mockUserRepo.findUserById.mockResolvedValueOnce({
            _id: '507f1f77bcf86cd799439011',
            name: 'Alice',
            email: 'alice@example.com',
            isVerified: true,
            isBlocked: false,
        });

        const okRes = await request(app)
            .get('/api/v1/auth/sessions')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`]);

        expect(okRes.status).toBe(200);
        expect(mockSessionService.listUserSessions).toHaveBeenCalledWith(
            '507f1f77bcf86cd799439011',
            'customer',
            'sess-valid',
        );
    });

    test('POST /api/v1/auth/admin/impersonate/:userId and /impersonation/stop enforce superAdmin, set cookies, and record activity logs', async () => {
        const adminId = '507f1f77bcf86cd799439020';
        const superAdminId = '507f1f77bcf86cd799439021';
        const targetId = '507f1f77bcf86cd799439022';

        const adminToken = createJwtAccessToken({
            userId: adminId,
            role: UserRole.ADMIN,
            userType: 'company',
            sessionId: 'sess-adm',
        });
        mockCompanyUserRepo.findById.mockResolvedValueOnce({
            _id: adminId,
            name: 'Admin User',
            email: 'admin@restro.com',
            role: UserRole.ADMIN,
            isVerified: true,
            isBlocked: false,
        });
        const forbiddenRes = await request(app)
            .post(`/api/v1/auth/admin/impersonate/${targetId}`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${adminToken}`]);
        expect(forbiddenRes.status).toBe(403);

        const superAdminToken = createJwtAccessToken({
            userId: superAdminId,
            role: UserRole.SUPER_ADMIN,
            userType: 'company',
            sessionId: 'sess-sa',
        });
        mockCompanyUserRepo.findById.mockResolvedValueOnce({
            _id: superAdminId,
            name: 'Super Admin',
            email: 'super@restro.com',
            role: UserRole.SUPER_ADMIN,
            isVerified: true,
            isBlocked: false,
        });
        mockUserService.impersonateCompanyUser.mockResolvedValueOnce({
            user: {
                _id: targetId,
                name: 'Branch Manager',
                email: 'branch@restro.com',
                role: UserRole.BRANCH_ADMIN,
                impersonatedBy: {
                    userId: superAdminId,
                    name: 'Super Admin',
                    email: 'super@restro.com',
                    role: UserRole.SUPER_ADMIN,
                },
            },
            jwtAccessToken: 'imp-access-jwt',
            jwtRefreshToken: 'imp-refresh-jwt',
        });

        const impRes = await request(app)
            .post(`/api/v1/auth/admin/impersonate/${targetId}`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superAdminToken}`]);
        expect(impRes.status).toBe(200);
        expect(impRes.body.data.impersonatedBy.userId).toBe(superAdminId);
        expect(mockEventLogService.recordCompanyEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: superAdminId,
                actionType: 'COMPANY_IMPERSONATION_STARTED',
                targetId,
            }),
        );

        const activeImpToken = createJwtAccessToken({
            userId: targetId,
            role: UserRole.BRANCH_ADMIN,
            userType: 'company',
            sessionId: 'sess-sa',
            impersonatedBy: {
                userId: superAdminId,
                role: UserRole.SUPER_ADMIN,
                sessionId: 'sess-sa',
            },
        });
        mockUserService.stopImpersonation.mockResolvedValueOnce({
            user: {
                _id: superAdminId,
                name: 'Super Admin',
                email: 'super@restro.com',
                role: UserRole.SUPER_ADMIN,
            },
            jwtAccessToken: 'sa-access-jwt',
            jwtRefreshToken: 'sa-refresh-jwt',
            impersonatedTarget: {
                userId: targetId,
                name: 'Branch Manager',
                email: 'branch@restro.com',
                role: UserRole.BRANCH_ADMIN,
            },
        });

        const stopRes = await request(app)
            .post('/api/v1/auth/impersonation/stop')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${activeImpToken}`]);
        expect(stopRes.status).toBe(200);
        expect(stopRes.body.data.role).toBe(UserRole.SUPER_ADMIN);
        expect(mockEventLogService.recordCompanyEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: superAdminId,
                actionType: 'COMPANY_IMPERSONATION_ENDED',
                targetId,
            }),
        );
    });
});
