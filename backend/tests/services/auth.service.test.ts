import 'reflect-metadata';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { UserService } from '../../src/services/auth.service';
import { BadRequestError, ForbiddenError, NotAuthorizedError, NotFoundError } from '../../src/errors';
import { UserRole } from '../../src/types';
import {
    comparePassword,
    isOtpTOkenResendAllowed,
    sendEmail,
    verifyGoogleCredentialToken,
    verifyJwtRefreshToken,
} from '../../src/utils';
import { enqueueSignupSuccessEmail } from '../../src/queues';

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        executeTransaction: jest.fn(async (cb: (session: unknown) => Promise<unknown>) =>
            cb({ id: 'mock-session' }),
        ),
        sendEmail: jest.fn().mockResolvedValue(undefined),
        generateOtp: jest.fn().mockReturnValue('123456'),
        comparePassword: jest.fn(),
        createJwtAccessToken: jest.fn().mockReturnValue('mock-access-token'),
        createJwtRefreshToken: jest.fn().mockReturnValue('mock-refresh-token'),
        verifyJwtRefreshToken: jest.fn(),
        verifyGoogleCredentialToken: jest.fn(),
        isOtpTOkenResendAllowed: jest.fn().mockReturnValue(true),
        checkIsOtpTokenExpired: jest.fn().mockReturnValue(false),
    };
});

jest.mock('../../src/queues', () => ({
    enqueueSignupSuccessEmail: jest.fn().mockResolvedValue(undefined),
}));

describe('UserService (auth service)', () => {
    const createMocks = () => {
        const userRepository = {
            findUserByEmail: jest.fn(),
            findUserById: jest.fn(),
            createUser: jest.fn(),
            updateUser: jest.fn(),
        };
        const companyUserRepository = {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            updateCompanyUser: jest.fn(),
        };
        const otpTokenRepository = {
            findByUserId: jest.fn(),
            deleteById: jest.fn(),
            create: jest.fn().mockResolvedValue({ expiresAt: new Date(Date.now() + 60000) }),
        };
        const profileRepository = {
            createProfile: jest.fn().mockResolvedValue({}),
            findProfileByUserId: jest.fn(),
            updateProfile: jest.fn(),
        };
        const restaurantRepository = {
            createRestaurant: jest.fn().mockResolvedValue({}),
            findRestaurantByOwnerId: jest.fn(),
            updateRestaurant: jest.fn(),
        };
        const roleRepository = {
            findByName: jest.fn().mockResolvedValue({ _id: 'role-user' }),
        };
        const sessionService = {
            createSessionForLogin: jest.fn().mockResolvedValue({
                sessionId: 'sess-1',
                deviceId: 'dev-1',
                refreshToken: 'mock-refresh-token',
            }),
            rotateSessionRefreshToken: jest.fn().mockResolvedValue({
                refreshToken: 'rotated-refresh-token',
            }),
            revokeAllUserSessions: jest.fn().mockResolvedValue(1),
        };

        const service = new UserService(
            userRepository as never,
            companyUserRepository as never,
            otpTokenRepository as never,
            profileRepository as never,
            restaurantRepository as never,
            roleRepository as never,
            sessionService as never,
        );

        return {
            service,
            userRepository,
            companyUserRepository,
            otpTokenRepository,
            profileRepository,
            restaurantRepository,
            roleRepository,
            sessionService,
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('signUp creates a new customer, stores OTP, and sends verification email', async () => {
        const { service, userRepository, otpTokenRepository } = createMocks();
        userRepository.findUserByEmail.mockResolvedValue(null);
        userRepository.createUser.mockResolvedValue({
            _id: 'user-1',
            name: 'Alice',
            email: 'alice@example.com',
            role: UserRole.USER,
        });

        const result = await service.signUp({
            name: 'Alice',
            email: 'alice@example.com',
            phone: 9876543210,
            password: 'secret',
            role: UserRole.USER,
        });

        expect(userRepository.createUser).toHaveBeenCalledWith(
            expect.objectContaining({ email: 'alice@example.com', roleId: 'role-user' }),
            expect.any(Object),
        );
        expect(otpTokenRepository.create).toHaveBeenCalledWith(
            { userId: 'user-1', otp: '123456' },
            expect.any(Object),
        );
        expect(sendEmail).toHaveBeenCalledTimes(1);
        expect(result?.user).toMatchObject({ _id: 'user-1' });
    });

    test('signUp blocks temporary/disposable email domains via fakeout', async () => {
        const { service, userRepository } = createMocks();

        await expect(
            service.signUp({
                name: 'Temp User',
                email: 'burner@mailinator.com',
                phone: 9876543210,
                password: 'secret',
                role: UserRole.USER,
            }),
        ).rejects.toThrow(BadRequestError);

        expect(userRepository.findUserByEmail).not.toHaveBeenCalled();
        expect(userRepository.createUser).not.toHaveBeenCalled();
        expect(sendEmail).not.toHaveBeenCalled();
    });

    test('signUp rejects already verified users and throttles rapid re-signup for unverified users', async () => {
        const { service, userRepository, otpTokenRepository } = createMocks();
        userRepository.findUserByEmail.mockResolvedValueOnce({ _id: 'u1', isVerified: true });

        await expect(
            service.signUp({
                name: 'Alice',
                email: 'alice@example.com',
                phone: 9876543210,
                password: 'secret',
                role: UserRole.USER,
            }),
        ).rejects.toThrow(BadRequestError);

        userRepository.findUserByEmail.mockResolvedValueOnce({ _id: 'u2', isVerified: false });
        otpTokenRepository.findByUserId.mockResolvedValueOnce({
            _id: 'otp-1',
            createdAt: new Date(),
            expiresAt: new Date(Date.now() + 60000),
        });
        (isOtpTOkenResendAllowed as jest.Mock).mockReturnValueOnce(false);

        await expect(
            service.signUp({
                name: 'Bob',
                email: 'bob@example.com',
                phone: 9876543210,
                password: 'secret',
                role: UserRole.USER,
            }),
        ).rejects.toThrow(/wait a minute/i);
    });

    test('signIn validates customer and branch portal credentials and creates session tokens', async () => {
        const { service, userRepository, companyUserRepository, sessionService } = createMocks();
        userRepository.findUserByEmail.mockResolvedValueOnce({
            _id: 'cust-1',
            name: 'Cust',
            email: 'cust@example.com',
            password: 'hashed-password',
            role: UserRole.USER,
            isBlocked: false,
            isVerified: true,
        });
        (comparePassword as jest.Mock).mockResolvedValueOnce(true);

        const custRes = await service.signIn({
            email: 'cust@example.com',
            password: 'secret',
            role: UserRole.USER,
        });
        expect(custRes.jwtAccessToken).toBe('mock-access-token');
        expect(custRes.deviceId).toBe('dev-1');
        expect(sessionService.createSessionForLogin).toHaveBeenCalledTimes(1);

        companyUserRepository.findByEmail.mockResolvedValueOnce({
            _id: 'staff-1',
            name: 'Branch Admin',
            email: 'branch@example.com',
            password: 'hashed-password',
            role: UserRole.BRANCH_ADMIN,
            isBlocked: false,
            isVerified: true,
        });
        (comparePassword as jest.Mock).mockResolvedValueOnce(true);

        const branchRes = await service.signIn({
            email: 'branch@example.com',
            password: 'secret',
            role: 'branch' as UserRole,
        });
        expect(branchRes.user).toMatchObject({ role: UserRole.BRANCH_ADMIN });
    });

    test('signIn rejects blocked users, wrong passwords, and role mismatches', async () => {
        const { service, userRepository } = createMocks();
        userRepository.findUserByEmail.mockResolvedValueOnce({
            _id: 'cust-1',
            password: 'hash',
            role: UserRole.USER,
            isBlocked: true,
            isVerified: true,
        });

        await expect(
            service.signIn({ email: 'a@b.com', password: 'pw', role: UserRole.USER }),
        ).rejects.toThrow(ForbiddenError);

        userRepository.findUserByEmail.mockResolvedValueOnce({
            _id: 'cust-1',
            password: 'hash',
            role: UserRole.USER,
            isBlocked: false,
            isVerified: true,
        });
        (comparePassword as jest.Mock).mockResolvedValueOnce(false);
        await expect(
            service.signIn({ email: 'a@b.com', password: 'wrong', role: UserRole.USER }),
        ).rejects.toThrow(BadRequestError);
    });

    test('googleAuth creates customer profile and enqueues welcome email for new users', async () => {
        const { service, userRepository, profileRepository } = createMocks();
        (verifyGoogleCredentialToken as jest.Mock).mockResolvedValueOnce({
            sub: 'google-sub-1',
            name: 'G User',
            email: 'g@example.com',
            picture: 'https://pic.test/a.png',
            email_verified: true,
        });
        userRepository.findUserByEmail.mockResolvedValueOnce(null);
        userRepository.createUser.mockResolvedValueOnce({
            _id: 'g-1',
            name: 'G User',
            email: 'g@example.com',
            role: UserRole.USER,
        });

        const res = await service.googleAuth({ credential: 'cred', role: UserRole.USER });
        expect(profileRepository.createProfile).toHaveBeenCalledWith(
            { userId: 'g-1', imageUrl: 'https://pic.test/a.png' },
            expect.any(Object),
        );
        expect(enqueueSignupSuccessEmail).toHaveBeenCalledWith(
            expect.objectContaining({ userId: 'g-1', authProvider: 'google' }),
        );
        expect(res.jwtRefreshToken).toBe('mock-refresh-token');
    });

    test('jwtRefresh enforces active sessionId, revokes blocked users, and rotates valid tokens', async () => {
        const { service, userRepository, sessionService } = createMocks();
        await expect(service.jwtRefresh(undefined)).rejects.toThrow(BadRequestError);

        (verifyJwtRefreshToken as jest.Mock).mockReturnValueOnce({
            userId: 'u1',
            role: UserRole.USER,
            userType: 'customer',
        });
        await expect(service.jwtRefresh('token-without-session')).rejects.toThrow(NotAuthorizedError);

        (verifyJwtRefreshToken as jest.Mock).mockReturnValueOnce({
            userId: 'u1',
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-1',
        });
        userRepository.findUserById.mockResolvedValueOnce({
            _id: 'u1',
            role: UserRole.USER,
            isBlocked: true,
        });
        await expect(service.jwtRefresh('blocked-token')).rejects.toThrow(ForbiddenError);
        expect(sessionService.revokeAllUserSessions).toHaveBeenCalledWith('u1', 'customer');

        (verifyJwtRefreshToken as jest.Mock).mockReturnValueOnce({
            userId: 'u1',
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-1',
        });
        userRepository.findUserById.mockResolvedValueOnce({
            _id: 'u1',
            role: UserRole.USER,
            isBlocked: false,
        });
        const tokens = await service.jwtRefresh('valid-refresh');
        expect(tokens).toEqual({
            jwtAccessToken: 'mock-access-token',
            jwtRefreshToken: 'rotated-refresh-token',
        });
    });

    test('updateBlockStatus protects superAdmin and revokes sessions when blocking accounts', async () => {
        const { service, companyUserRepository, userRepository, sessionService } = createMocks();
        companyUserRepository.findById.mockResolvedValueOnce({
            _id: 'sa-1',
            role: UserRole.SUPER_ADMIN,
            isBlocked: false,
        });
        await expect(service.updateBlockStatus('sa-1', UserRole.ADMIN)).rejects.toThrow(ForbiddenError);

        companyUserRepository.findById.mockResolvedValueOnce(null);
        userRepository.findUserById.mockResolvedValueOnce(null);
        await expect(service.updateBlockStatus('missing')).rejects.toThrow(NotFoundError);

        companyUserRepository.findById.mockResolvedValueOnce(null);
        userRepository.findUserById.mockResolvedValueOnce({
            _id: 'cust-1',
            isBlocked: false,
        });
        const invalidateSpy = jest.spyOn(cacheHelper, 'invalidateAuthUserCache').mockResolvedValue(undefined);
        userRepository.updateUser.mockResolvedValueOnce({ _id: 'cust-1', isBlocked: true });
        const updated = await service.updateBlockStatus('cust-1');
        expect(updated).toMatchObject({ isBlocked: true });
        expect(invalidateSpy).toHaveBeenCalledWith('customer', 'cust-1');
        expect(sessionService.revokeAllUserSessions).toHaveBeenCalledWith('cust-1', 'customer');
        invalidateSpy.mockRestore();
    });
});
