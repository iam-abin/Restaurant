import 'reflect-metadata';
import { OtpService } from '../../src/services/otp.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../src/errors';
import { UserRole } from '../../src/types';
import * as utils from '../../src/utils';

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        executeTransaction: jest.fn(async (cb: (session: unknown) => Promise<unknown>) =>
            cb({ id: 'mock-session' }),
        ),
        generateOtp: jest.fn().mockReturnValue('654321'),
        createToken: jest.fn().mockReturnValue('reset-token-123'),
        sendEmail: jest.fn().mockResolvedValue(undefined),
        isOtpTOkenResendAllowed: jest.fn().mockReturnValue(true),
        checkIsOtpTokenExpired: jest.fn().mockReturnValue(false),
        calculateExpiryTime: jest.fn().mockReturnValue(300),
    };
});

describe('OtpService', () => {
    const createMocks = () => {
        const userRepository = {
            findUserById: jest.fn(),
            findUserByEmail: jest.fn(),
            updateUser: jest.fn(),
        };
        const otpTokenRepository = {
            findByUserId: jest.fn(),
            findByResetToken: jest.fn(),
            create: jest.fn().mockResolvedValue({ expiresAt: new Date(Date.now() + 60000) }),
            deleteById: jest.fn(),
        };
        const profileRepository = {
            createProfile: jest.fn().mockResolvedValue({}),
        };
        const restaurantRepository = {
            createRestaurant: jest.fn().mockResolvedValue({}),
        };

        const service = new OtpService(
            userRepository as never,
            otpTokenRepository as never,
            profileRepository as never,
            restaurantRepository as never,
        );
        return {
            service,
            userRepository,
            otpTokenRepository,
            profileRepository,
            restaurantRepository,
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('verifyOtp verifies customer, creates profile, and deletes OTP token', async () => {
        const { service, userRepository, otpTokenRepository, profileRepository } = createMocks();
        userRepository.findUserById.mockResolvedValue({
            _id: 'u1',
            isVerified: false,
            role: UserRole.USER,
        });
        otpTokenRepository.findByUserId.mockResolvedValue({
            _id: 'otp-1',
            otp: '654321',
            expiresAt: new Date(Date.now() + 60000),
        });
        userRepository.updateUser.mockResolvedValue({ _id: 'u1', isVerified: true });

        const res = await service.verifyOtp('u1', '654321');
        expect(profileRepository.createProfile).toHaveBeenCalledWith({ userId: 'u1' }, expect.any(Object));
        expect(otpTokenRepository.deleteById).toHaveBeenCalledWith('otp-1', expect.any(Object));
        expect(res).toMatchObject({ isVerified: true });
    });

    test('verifyOtp rejects invalid OTP and already verified users', async () => {
        const { service, userRepository, otpTokenRepository } = createMocks();
        userRepository.findUserById.mockResolvedValueOnce({ _id: 'u1', isVerified: true });
        await expect(service.verifyOtp('u1', '654321')).rejects.toThrow(BadRequestError);

        userRepository.findUserById.mockResolvedValueOnce({ _id: 'u1', isVerified: false });
        otpTokenRepository.findByUserId.mockResolvedValueOnce({
            _id: 'otp-1',
            otp: '999999',
            expiresAt: new Date(Date.now() + 60000),
        });
        await expect(service.verifyOtp('u1', '111111')).rejects.toThrow(/Invalid otp/i);
    });

    test('forgotPassword generates unique reset token and emails verified user', async () => {
        const { service, userRepository, otpTokenRepository } = createMocks();
        userRepository.findUserByEmail.mockResolvedValueOnce(null);
        await expect(service.forgotPassword('none@example.com')).rejects.toThrow(NotFoundError);

        userRepository.findUserByEmail.mockResolvedValueOnce({ _id: 'u1', isVerified: false });
        await expect(service.forgotPassword('unv@example.com')).rejects.toThrow(ForbiddenError);

        userRepository.findUserByEmail.mockResolvedValueOnce({
            _id: 'u1',
            email: 'u1@example.com',
            isVerified: true,
        });
        otpTokenRepository.findByUserId.mockResolvedValueOnce(null);
        otpTokenRepository.findByResetToken.mockResolvedValueOnce(null);

        const data = await service.forgotPassword('u1@example.com');
        expect(otpTokenRepository.create).toHaveBeenCalledWith(
            { userId: 'u1', resetToken: 'reset-token-123' },
            expect.any(Object),
        );
        expect(utils.sendEmail).toHaveBeenCalledWith('u1@example.com', expect.any(Object));
        expect(data.user).toMatchObject({ _id: 'u1' });
    });

    test('resetPassword updates password when reset token is valid', async () => {
        const { service, userRepository, otpTokenRepository } = createMocks();
        userRepository.findUserById.mockResolvedValue({ _id: 'u1' });
        otpTokenRepository.findByUserId.mockResolvedValue({
            _id: 'tok-1',
            expiresAt: new Date(Date.now() + 60000),
        });
        userRepository.updateUser.mockResolvedValue({ _id: 'u1', email: 'u1@example.com' });

        const updated = await service.resetPassword('u1', 'newPass123');
        expect(userRepository.updateUser).toHaveBeenCalledWith('u1', { password: 'newPass123' });
        expect(updated).toMatchObject({ _id: 'u1' });
    });
});
