import { autoInjectable } from 'tsyringe';
import { ClientSession } from 'mongoose';
import { RESET_PASSWORD_URL } from '../constants';
import { IOtpTokenDocument, IUserDocument } from '../database/models';
import {
    OtpTokenRepository,
    ProfileRepository,
    RestaurantRepository,
    UserRepository,
} from '../database/repositories';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors';
import { invalidateAuthUserCache } from '../helpers/cache.helper';
import { getForgotPasswordEmailTemplate } from '../templates/forgot-password-email';
import { getEmailVerificationTemplate } from '../templates/signup-verification-email';
import {
    IEmailTemplate,
    IForgotPasswordData,
    IOtpTokenData,
    IUser,
    IVerifyResetTokenData,
    UserRole,
} from '../types';
import {
    calculateExpiryTime,
    checkIsOtpTokenExpired,
    createToken,
    executeTransaction,
    generateOtp,
    hashToken,
    isOtpTOkenResendAllowed,
    sendEmail,
} from '../utils';
import { SessionService } from './session.service';

@autoInjectable()
export class OtpService {
    constructor(
        private readonly userRepository: UserRepository,
        private readonly otpTokenRepository: OtpTokenRepository,
        private readonly profileRepository: ProfileRepository,
        private readonly restaurantRepository: RestaurantRepository,
        private readonly sessionService?: SessionService,
    ) {}

    public verifyOtp = async (userId: string, otp: string): Promise<IUserDocument | null> => {
        const updatedUser = await executeTransaction(async (session) => {
            const user: IUserDocument = await this.validateUserExistence(userId, session);

            // Check if the user is already verified
            if (user.isVerified) throw new BadRequestError('You are already verified. Please signin');

            // If user is not verified, Check otp
            const otpData: IOtpTokenDocument | null = await this.otpTokenRepository.findByUserId(
                userId,
                session,
            );
            const validatedOtpData: IOtpTokenDocument = await this.validateOtpOrResetToken(otpData);

            if (otp !== validatedOtpData.otp) throw new BadRequestError('Invalid otp');

            // Update the user's verification status
            const verifiedUser: IUserDocument | null = await this.userRepository.updateUser(
                userId,
                { isVerified: true },
                session,
            );
            if (user.role === UserRole.USER) {
                await this.profileRepository.createProfile({ userId }, session);
            } else if (user.role === UserRole.BRANCH_ADMIN) {
                await this.restaurantRepository.createRestaurant({ ownerId: userId }, session);
            }

            await this.otpTokenRepository.deleteById(validatedOtpData._id.toString(), session);

            return verifiedUser;
        });

        await invalidateAuthUserCache('customer', userId);
        return updatedUser;
    };

    public resendOtp = async (userId: string): Promise<IOtpTokenData> => {
        return executeTransaction(async (session) => {
            const user: IUserDocument = await this.validateUserExistence(userId, session);

            if (user.isVerified) throw new BadRequestError('You are already verified. Please signin');

            // Check if an OTP already exists and hasn't expired
            const existOtp: IOtpTokenDocument | null = await this.otpTokenRepository.findByUserId(
                userId,
                session,
            );
            if (existOtp) {
                const isResendTimeLimitCompleted: boolean = isOtpTOkenResendAllowed(existOtp.createdAt);
                if (!isResendTimeLimitCompleted) {
                    throw new BadRequestError(
                        'OTP has been recently sent. Please wait before requesting again.',
                    );
                }
                const isExpired: boolean = checkIsOtpTokenExpired(existOtp?.expiresAt);
                if (isExpired) {
                    // If otp expired, delete existing one before creating a new one
                    await this.otpTokenRepository.deleteById(existOtp._id.toString(), session);
                }
            }

            // Generate a new OTP and send confirmation email
            const otp: string = generateOtp();
            const otpResponse: IOtpTokenDocument = await this.otpTokenRepository.create(
                { userId, otp },
                session,
            );

            const emailTemplate: IEmailTemplate = getEmailVerificationTemplate(user.name, otp);
            await sendEmail(user.email, emailTemplate);
            return { user, otpOrTokenExpiresAt: otpResponse.expiresAt };
        });
    };

    public forgotPassword = async (email: string): Promise<IForgotPasswordData> => {
        return executeTransaction(async (session) => {
            const user: IUser | null = await this.userRepository.findUserByEmail(email, session);
            if (!user) throw new NotFoundError('This user does not exist');
            if (!user.isVerified)
                throw new ForbiddenError(
                    'You are not verified. Please signup again with email to get verified',
                );

            // Check if a Token already exists and hasn't expired
            const existToken: IOtpTokenDocument | null = await this.otpTokenRepository.findByUserId(
                user._id.toString(),
                session,
            );
            if (existToken) {
                const isResendTimeLimitCompleted: boolean = isOtpTOkenResendAllowed(existToken.createdAt);
                if (!isResendTimeLimitCompleted) {
                    throw new BadRequestError(
                        'Token has been recently sent. Please wait a minute before requesting again.',
                    );
                }

                const isExpired: boolean = checkIsOtpTokenExpired(existToken?.expiresAt);
                if (isExpired) {
                    // If token expired, delete existing one before creating a new one
                    await this.otpTokenRepository.deleteById(existToken._id.toString(), session);
                }
            }

            const token: string = await this.generateUniqueResetToken();
            const hashedResetToken = hashToken(token);

            // Store only SHA-256 hash in DB; send plaintext token solely via email link
            const tokenData: IOtpTokenDocument = await this.otpTokenRepository.create(
                { userId: user._id.toString(), resetToken: hashedResetToken },
                session,
            );

            const resetURL: string = `${RESET_PASSWORD_URL}/${token}`;
            const otpExpiryInSeconds = calculateExpiryTime(tokenData.expiresAt);
            const emailTemplate: IEmailTemplate = getForgotPasswordEmailTemplate(
                resetURL,
                otpExpiryInSeconds,
            );
            await sendEmail(email, emailTemplate);
            return { email: user.email, otpOrTokenExpiresAt: tokenData.expiresAt };
        });
    };

    public verifyResetToken = async (resetToken: string): Promise<IVerifyResetTokenData> => {
        const hashedResetToken = hashToken(resetToken.trim());
        const resetTokenData: IOtpTokenDocument | null =
            await this.otpTokenRepository.findByResetToken(hashedResetToken);

        const validatedTokenData: IOtpTokenDocument = await this.validateOtpOrResetToken(resetTokenData);

        const user: IUserDocument = await this.validateUserExistence(validatedTokenData.userId.toString());

        return { email: user.email };
    };

    public resetPassword = async (resetToken: string, password: string): Promise<IVerifyResetTokenData> => {
        const hashedResetToken = hashToken(resetToken.trim());
        let expiredTokenId: string | null = null;

        const updatedUser = await executeTransaction(async (session) => {
            const resetTokenData: IOtpTokenDocument | null = this.otpTokenRepository.consumeByResetToken
                ? await this.otpTokenRepository.consumeByResetToken(hashedResetToken, session)
                : await this.otpTokenRepository.findByResetToken(hashedResetToken);

            if (!resetTokenData) {
                throw new BadRequestError('Reset token has expired');
            }

            if (checkIsOtpTokenExpired(resetTokenData.expiresAt)) {
                expiredTokenId = resetTokenData._id.toString();
                throw new BadRequestError('Reset token has expired');
            }

            if (!this.otpTokenRepository.consumeByResetToken) {
                await this.otpTokenRepository.deleteById(resetTokenData._id.toString(), session);
            }

            const user: IUserDocument = await this.validateUserExistence(
                resetTokenData.userId.toString(),
                session,
            );

            const savedUser = await this.userRepository.updateUser(
                user._id.toString(),
                { password },
                session,
            );
            if (!savedUser) throw new NotFoundError('This user does not exist.');
            return savedUser;
        }).catch(async (error: unknown) => {
            if (expiredTokenId) {
                await this.otpTokenRepository.deleteById(expiredTokenId).catch(() => undefined);
            }
            throw error;
        });

        const userId = updatedUser._id.toString();
        await Promise.all([
            this.sessionService?.revokeAllUserSessions(userId, 'customer'),
            invalidateAuthUserCache('customer', userId),
        ]);

        return { email: updatedUser.email };
    };

    private validateUserExistence = async (
        userId: string,
        session?: ClientSession,
    ): Promise<IUserDocument> => {
        const user: IUserDocument | null = await this.userRepository.findUserById(userId, session);
        if (!user) throw new NotFoundError('This user does not exist.');
        return user;
    };

    private validateOtpOrResetToken = async (
        otpOrResetTokenData: IOtpTokenDocument | null,
        isOtp: boolean = false,
    ): Promise<IOtpTokenDocument> => {
        if (!otpOrResetTokenData) throw new BadRequestError(`${isOtp ? 'Otp' : 'Reset token'} has expired`);

        // If the token expiration time is lesser than ttl expiry time
        const isExpired: boolean = checkIsOtpTokenExpired(otpOrResetTokenData?.expiresAt);
        if (isExpired) {
            await this.otpTokenRepository.deleteById(otpOrResetTokenData._id.toString());
            throw new BadRequestError(`${isOtp ? 'Otp' : 'Reset token'} has expired`);
        }
        return otpOrResetTokenData;
    };

    private generateUniqueResetToken = async (): Promise<string> => {
        let token: string = '';
        const maxAttempts = 10;

        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            token = createToken();
            const resetTokenData: IOtpTokenDocument | null = await this.otpTokenRepository.findByResetToken(
                hashToken(token),
            );
            if (!resetTokenData) break;

            if (attempt === maxAttempts - 1) {
                throw new BadRequestError('Unable to generate a unique token after multiple attempts.');
            }
        }
        return token;
    };
}
