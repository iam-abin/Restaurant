import 'reflect-metadata';
import { sendEmail, verifyGoogleCredentialToken } from '../../src/utils';
import * as signupEmailQueue from '../../src/queues/signup-email.queue';
import { processSignupSuccessEmailJob } from '../../src/workers/signup-email.worker';
import { getSignupSuccessEmailTemplate } from '../../src/templates/signup-success-email';
import { UserService } from '../../src/services/auth.service';
import { REDIS_APP_PREFIX, REDIS_QUEUE_PREFIX, SIGNUP_SUCCESS_EMAIL_JOB } from '../../src/constants';
import { UserRole } from '../../src/types';

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        sendEmail: jest.fn(),
        verifyGoogleCredentialToken: jest.fn(),
        executeTransaction: jest.fn(async (cb: (session: unknown) => Promise<unknown>) => cb({})),
        createJwtAccessToken: jest.fn(() => 'access-token'),
        createJwtRefreshToken: jest.fn(() => 'refresh-token'),
        winstonLogError: jest.fn(),
        winstonLogInfo: jest.fn(),
    };
});

describe('BullMQ Google signup-success email queue & worker', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    test('uses REDIS_APP_PREFIX for REDIS_QUEUE_PREFIX', () => {
        expect(REDIS_QUEUE_PREFIX).toBe(`${REDIS_APP_PREFIX}:bull`);
    });

    test('enqueueSignupSuccessEmail enqueues job and fails open if queue.add rejects', async () => {
        const mockQueue = { add: jest.fn().mockResolvedValue({ id: 'job-1' }) };
        const payload = {
            userId: 'user-1',
            name: 'Abin Varghese',
            email: 'abin@example.com',
            role: UserRole.USER,
            authProvider: 'google' as const,
        };

        const ok = await signupEmailQueue.enqueueSignupSuccessEmail(payload, mockQueue);
        expect(ok).toBe(true);
        expect(mockQueue.add).toHaveBeenCalledWith(SIGNUP_SUCCESS_EMAIL_JOB, payload, {
            jobId: 'google-signup-user-1',
        });

        const failingQueue = { add: jest.fn().mockRejectedValue(new Error('Redis down')) };
        const failedOk = await signupEmailQueue.enqueueSignupSuccessEmail(payload, failingQueue);
        expect(failedOk).toBe(false);
    });

    test('processSignupSuccessEmailJob renders safe template and sends email', async () => {
        (sendEmail as jest.Mock).mockResolvedValueOnce({ messageId: 'msg-1' });

        await processSignupSuccessEmailJob({
            id: 'google-signup-user-1',
            data: {
                userId: 'user-1',
                name: 'Abin <Script>',
                email: 'abin@example.com',
                role: UserRole.USER,
                authProvider: 'google',
            },
        });

        const expectedTemplate = getSignupSuccessEmailTemplate('Abin <Script>');
        expect(expectedTemplate.html).toContain('Abin &lt;Script&gt;');
        expect(sendEmail).toHaveBeenCalledWith('abin@example.com', expectedTemplate);
    });

    test('UserService.googleAuth enqueues signup-success email only for newly created Google users', async () => {
        const enqueueSpy = jest.spyOn(signupEmailQueue, 'enqueueSignupSuccessEmail').mockResolvedValue(true);

        (verifyGoogleCredentialToken as jest.Mock).mockResolvedValue({
            sub: 'google-sub-1',
            name: 'New Google User',
            email: 'newgoogle@example.com',
            picture: 'https://example.com/avatar.png',
            email_verified: true,
            iat: 1000,
            exp: 999999,
        });

        const createdUser = {
            _id: '507f1f77bcf86cd799439011',
            name: 'New Google User',
            email: 'newgoogle@example.com',
            role: UserRole.USER,
            googleId: 'google-sub-1',
            isVerified: true,
            isBlocked: false,
        };

        const userRepository = {
            findUserByEmail: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(createdUser),
            createUser: jest.fn().mockResolvedValue(createdUser),
        };
        const companyUserRepository = {};
        const otpTokenRepository = {};
        const profileRepository = {
            createProfile: jest.fn().mockResolvedValue({}),
            findProfileByUserId: jest.fn().mockResolvedValue({ imageUrl: 'https://example.com/avatar.png' }),
        };
        const restaurantRepository = {};
        const roleRepository = {
            findByName: jest.fn().mockResolvedValue({ _id: 'role-user-id' }),
        };
        const sessionService = {
            createSessionForLogin: jest.fn().mockResolvedValue({
                sessionId: 'sess-1',
                deviceId: 'dev-1',
                expiresAt: new Date(Date.now() + 60000),
            }),
        };

        const authService = new UserService(
            userRepository as never,
            companyUserRepository as never,
            otpTokenRepository as never,
            profileRepository as never,
            restaurantRepository as never,
            roleRepository as never,
            sessionService as never,
        );

        // First login -> new user signup via Google => should enqueue welcome email
        await authService.googleAuth({ credential: 'cred-1', role: UserRole.USER });
        expect(enqueueSpy).toHaveBeenCalledTimes(1);
        expect(enqueueSpy).toHaveBeenCalledWith({
            userId: '507f1f77bcf86cd799439011',
            name: 'New Google User',
            email: 'newgoogle@example.com',
            role: UserRole.USER,
            authProvider: 'google',
        });

        enqueueSpy.mockClear();

        // Second login -> existing Google user signing back in => should NOT enqueue signup email
        await authService.googleAuth({ credential: 'cred-1', role: UserRole.USER });
        expect(enqueueSpy).not.toHaveBeenCalled();

        enqueueSpy.mockRestore();
    });
});
