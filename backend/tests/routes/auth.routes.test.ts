import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error.handler';
import { TokenType, UserRole } from '../../src/types';
import { createJwtAccessToken } from '../../src/utils';

const mockUserService = {
    signIn: jest.fn(),
    signUp: jest.fn(),
    googleAuth: jest.fn(),
    jwtRefresh: jest.fn(),
    updateBlockStatus: jest.fn(),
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

    test('POST /api/v1/auth/password/forgot validates email and enforces 3-request IP+Email limit', async () => {
        mockOtpService.forgotPassword.mockResolvedValue({
            user: { _id: 'cust-3', email: 'resetme@example.com' },
            otpOrTokenExpiresAt: new Date(),
        });

        for (let i = 0; i < 3; i++) {
            const res = await request(app)
                .post('/api/v1/auth/password/forgot')
                .send({ email: 'resetme@example.com' });
            expect(res.status).toBe(200);
        }

        const blocked = await request(app)
            .post('/api/v1/auth/password/forgot')
            .send({ email: 'resetme@example.com' });
        expect(blocked.status).toBe(429);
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
});
