import { randomUUID } from 'crypto';
import { isDisposableEmail } from 'fakeout';
import { autoInjectable } from 'tsyringe';
import { BadRequestError, ForbiddenError, NotAuthorizedError, NotFoundError } from '../errors';
import { invalidateAuthUserCache } from '../helpers/cache.helper';
import {
    isOtpTOkenResendAllowed,
    generateOtp,
    comparePassword,
    createJwtAccessToken,
    sendEmail,
    verifyJwtRefreshToken,
    createJwtRefreshToken,
    verifyGoogleCredentialToken,
    executeTransaction,
    checkIsOtpTokenExpired,
} from '../utils';
import {
    CompanyUserRepository,
    OtpTokenRepository,
    ProfileRepository,
    RestaurantRepository,
    RoleRepository,
    UserRepository,
} from '../database/repositories';
import {
    ICompanyUserDocument,
    IOtpTokenDocument,
    IProfileDocument,
    IRestaurantDocument,
    IUserDocument,
} from '../database/models';
import {
    COMPANY_USER_ROLES,
    CompanyRole,
    DecodedGoogleToken,
    ICompanyUser,
    IEmailTemplate,
    IGoogleAuth,
    IGoogleAuthCredential,
    ISignin,
    ISessionDeviceMeta,
    ISignup,
    Tokens,
    IJwtPayload,
    UserRole,
    ISigninData,
    ISignupData,
    IUser,
} from '../types';
import { getEmailVerificationTemplate } from '../templates/signup-verification-email';
import { executeCompanyImpersonation, executeStopImpersonation } from '../helpers/impersonation.helper';
import { enqueueSignupSuccessEmail } from '../queues';
import { SessionService } from './session.service';

@autoInjectable()
export class UserService {
    constructor(
        private readonly userRepository: UserRepository,
        private readonly companyUserRepository: CompanyUserRepository,
        private readonly otpTokenRepository: OtpTokenRepository,
        private readonly profileRepository: ProfileRepository,
        private readonly restaurantRepository: RestaurantRepository,
        private readonly roleRepository: RoleRepository,
        private readonly sessionService: SessionService,
    ) {}

    public signUp = async (userRegisterDto: ISignup): Promise<ISignupData | null> => {
        if (isDisposableEmail(userRegisterDto.email.trim())) {
            throw new BadRequestError('Temporary or disposable email addresses are not allowed for signup');
        }

        return executeTransaction(async (session) => {
            const { name, email } = userRegisterDto;
            const existingUser: IUser | null = await this.userRepository.findUserByEmail(email, session);
            // If the user already exists but is not verified
            if (existingUser && !existingUser.isVerified) {
                // Check if an OTP already exists and hasn't expired (optional, based on use case)
                const existingOtp: IOtpTokenDocument | null = await this.otpTokenRepository.findByUserId(
                    existingUser._id.toString(),
                    session,
                );
                if (existingOtp) {
                    const isExpired: boolean = checkIsOtpTokenExpired(existingOtp?.expiresAt);
                    if (!isExpired) {
                        const isResendTimeLimitCompleted = isOtpTOkenResendAllowed(existingOtp.createdAt);
                        if (!isResendTimeLimitCompleted) {
                            throw new BadRequestError(
                                'OTP has been recently sent. Please wait a minute before requesting again.',
                            );
                        } else {
                            await this.otpTokenRepository.deleteById(existingOtp._id.toString(), session);
                        }
                    }
                }

                const otp: string = generateOtp();
                const otpResponse: IOtpTokenDocument = await this.otpTokenRepository.create(
                    { userId: existingUser._id.toString(), otp },
                    session,
                );

                // Update if user enter new name or password
                const updatedUser: IUserDocument | null = await this.userRepository.updateUser(
                    existingUser._id.toString(),
                    userRegisterDto,
                    session,
                );

                if (!updatedUser) throw new BadRequestError('User update failed');

                await this.sendVerificationEmail(name, email, otp);

                return { user: updatedUser, otpOrTokenExpiresAt: otpResponse.expiresAt };
            }

            // If the user is already verified, throw an error
            if (existingUser) throw new BadRequestError('User already exists');

            const roleDoc = await this.roleRepository.findByName(userRegisterDto.role, session);
            const userPayload: ISignup = roleDoc
                ? { ...userRegisterDto, roleId: roleDoc._id.toString() }
                : userRegisterDto;

            // Create a new user and generate OTP and send confirmation email
            const user: IUserDocument = await this.userRepository.createUser(userPayload, session);
            const otp: string = generateOtp();
            const otpResponse: IOtpTokenDocument = await this.otpTokenRepository.create(
                { userId: user._id.toString(), otp },
                session,
            );

            await this.sendVerificationEmail(name, email, otp);
            return { user, otpOrTokenExpiresAt: otpResponse.expiresAt };
        });
    };

    public signIn = async (
        userSignInDto: ISignin,
        sessionMeta?: ISessionDeviceMeta,
    ): Promise<ISigninData> => {
        const { email, password, role } = userSignInDto;
        const isBranchPortalLogin = (role as string) === 'branch';
        const isCompanyUser = isBranchPortalLogin || COMPANY_USER_ROLES.includes(role as CompanyRole);
        const existingAccount: IUser | ICompanyUser | null = isCompanyUser
            ? await this.companyUserRepository.findByEmail(email)
            : await this.userRepository.findUserByEmail(email);

        if (!existingAccount) throw new BadRequestError('Invalid email or password');
        const { password: hashedPassword, ...user } = existingAccount;
        // Check if the customer is signedup using google
        if ('googleId' in user && user.googleId) throw new BadRequestError('use another way to login');
        if (isBranchPortalLogin) {
            if (user.role !== UserRole.BRANCH_ADMIN && user.role !== UserRole.BRANCH_EXECUTIVE) {
                throw new BadRequestError('Role is not matching');
            }
        } else if (user.role !== role) {
            throw new BadRequestError('Role is not matching');
        }

        if (user.isBlocked) throw new ForbiddenError('You are a blocked user');
        const isSamePassword: boolean = await comparePassword(password!, hashedPassword!);
        if (!isSamePassword) throw new BadRequestError('Invalid email or password');

        // Check if the user is verified
        if (!user.isVerified) {
            throw new ForbiddenError('You are not verified yet. Pleas verify by signup again to get otp.');
        }

        const { jwtAccessToken, jwtRefreshToken, deviceId } = await this.createSessionTokens(
            existingAccount,
            sessionMeta,
        );
        return { user, jwtAccessToken, jwtRefreshToken, deviceId };
    };

    public googleAuth = async (
        authCredential: IGoogleAuthCredential,
        sessionMeta?: ISessionDeviceMeta,
    ): Promise<ISigninData> => {
        const { credential, role } = authCredential;
        const { account, newSignupPayload } = await executeTransaction(async (session) => {
            const { name, email, picture, email_verified, sub }: DecodedGoogleToken =
                await verifyGoogleCredentialToken(credential);

            if (!email_verified) throw new ForbiddenError('Email is not verified');

            // Check if the user exists
            const existingUser: IUser | null = await this.userRepository.findUserByEmail(email, session);
            if (!existingUser) {
                const userData: Omit<IGoogleAuth, 'picture'> = {
                    name,
                    email,
                    imageUrl: picture,
                    role,
                    googleId: sub,
                };

                const roleDoc = await this.roleRepository.findByName(role, session);

                // Create a new user
                const user: IUserDocument = await this.userRepository.createUser(
                    {
                        ...userData,
                        ...(roleDoc ? { roleId: roleDoc._id.toString() } : {}),
                        isVerified: true,
                    },
                    session,
                );

                const userId: string = user._id.toString();
                if (user.role === UserRole.USER) {
                    await this.profileRepository.createProfile({ userId, imageUrl: picture }, session);
                } else if (user.role === UserRole.BRANCH_ADMIN) {
                    await this.restaurantRepository.createRestaurant(
                        { ownerId: userId, imageUrl: picture },
                        session,
                    );
                }

                return {
                    account: user,
                    newSignupPayload: {
                        userId,
                        name,
                        email,
                        role: user.role,
                        authProvider: 'google' as const,
                    },
                };
            }

            // Check if the user is loggedin using google
            if (!existingUser.googleId) throw new BadRequestError('use another way to login');
            if (existingUser.role !== role) throw new BadRequestError('Role is not matching');
            if (existingUser.isBlocked) throw new ForbiddenError('You are a blocked user');

            if (role === UserRole.BRANCH_ADMIN) {
                const restaurant: IRestaurantDocument | null =
                    await this.restaurantRepository.findRestaurantByOwnerId(
                        existingUser._id.toString(),
                        session,
                    );
                if (restaurant?.imageUrl !== picture) {
                    await this.restaurantRepository.updateRestaurant(
                        existingUser._id.toString(),
                        {
                            imageUrl: picture,
                        },
                        session,
                    );
                }
            } else if (role === UserRole.USER) {
                const profile: IProfileDocument | null = await this.profileRepository.findProfileByUserId(
                    existingUser._id.toString(),
                    session,
                );
                if (profile?.imageUrl !== picture) {
                    await this.profileRepository.updateProfile(
                        existingUser._id.toString(),
                        {
                            imageUrl: picture,
                        },
                        session,
                    );
                }
            }

            return {
                account: existingUser,
                newSignupPayload: null,
            };
        });

        const { jwtAccessToken, jwtRefreshToken, deviceId } = await this.createSessionTokens(
            account,
            sessionMeta,
        );

        if (newSignupPayload) {
            await enqueueSignupSuccessEmail(newSignupPayload);
        }

        return { user: account, jwtAccessToken, jwtRefreshToken, deviceId };
    };

    public jwtRefresh = async (jwtRefreshToken: string | undefined): Promise<Tokens> => {
        if (!jwtRefreshToken) throw new BadRequestError('Token refresh failed, signin again!');
        const { userId, role, userType, sessionId, impersonatedBy }: IJwtPayload =
            verifyJwtRefreshToken(jwtRefreshToken);
        if (!sessionId) {
            throw new NotAuthorizedError('Session has expired or been logged out. Please sign in again.');
        }

        const isCompanyUser = userType === 'company' || COMPANY_USER_ROLES.includes(role as CompanyRole);
        const resolvedUserType = isCompanyUser ? 'company' : 'customer';
        const user: IUserDocument | ICompanyUserDocument | null = isCompanyUser
            ? await this.companyUserRepository.findById(userId)
            : await this.userRepository.findUserById(userId);
        if (!user) throw new NotFoundError('This user does not exist');
        if (user.isBlocked) {
            if (!impersonatedBy) {
                await this.sessionService.revokeAllUserSessions(userId, resolvedUserType);
            }
            throw new ForbiddenError('You are a blocked user');
        }

        let resolvedImpersonatedBy = impersonatedBy;
        if (impersonatedBy) {
            const actor = await this.companyUserRepository.findById(impersonatedBy.userId);
            if (!actor || !actor.isVerified || actor.isBlocked || actor.role !== UserRole.SUPER_ADMIN) {
                await this.sessionService.revokeSessionById(sessionId);
                throw new NotAuthorizedError('Impersonation session is no longer valid');
            }
            resolvedImpersonatedBy = {
                ...impersonatedBy,
                role: actor.role,
                userName: actor.name,
                userEmail: actor.email,
            };
        }

        const rotated = await this.sessionService.rotateSessionRefreshToken({
            sessionId,
            incomingRefreshToken: jwtRefreshToken,
            buildRefreshToken: (sid) =>
                createJwtRefreshToken({
                    userId: user._id.toString(),
                    role: user.role,
                    userType: resolvedUserType,
                    sessionId: sid,
                    jti: randomUUID(),
                    ...(resolvedImpersonatedBy ? { impersonatedBy: resolvedImpersonatedBy } : {}),
                }),
        });

        const jwtAccessToken: string = createJwtAccessToken({
            userId: user._id.toString(),
            role: user.role,
            userType: resolvedUserType,
            sessionId,
            ...(resolvedImpersonatedBy ? { impersonatedBy: resolvedImpersonatedBy } : {}),
        });
        return { jwtAccessToken, jwtRefreshToken: rotated.refreshToken };
    };

    public impersonateCompanyUser = async (
        actor: IJwtPayload,
        targetUserId: string,
    ): Promise<ISigninData> => {
        return executeCompanyImpersonation({
            actor,
            targetUserId,
            companyUserRepository: this.companyUserRepository,
            sessionService: this.sessionService,
        });
    };

    public stopImpersonation = async (actor: IJwtPayload) => {
        return executeStopImpersonation({
            actor,
            companyUserRepository: this.companyUserRepository,
            sessionService: this.sessionService,
        });
    };

    public updateBlockStatus = async (
        userId: string,
        actorRole?: UserRole,
    ): Promise<IUserDocument | ICompanyUserDocument | null> => {
        const companyUser: ICompanyUserDocument | null = await this.companyUserRepository.findById(userId);
        if (companyUser) {
            if (companyUser.role === UserRole.SUPER_ADMIN) {
                throw new ForbiddenError('Cannot block or unblock a superAdmin account');
            }
            if (companyUser.role === UserRole.ADMIN && actorRole && actorRole !== UserRole.SUPER_ADMIN) {
                throw new ForbiddenError('Only superAdmin can block or unblock an admin account');
            }
            const nextBlocked = !companyUser.isBlocked;
            const updatedCompanyUser = await this.companyUserRepository.updateCompanyUser(userId, {
                isBlocked: nextBlocked,
            });
            await invalidateAuthUserCache('company', userId);
            if (nextBlocked) {
                await this.sessionService.revokeAllUserSessions(userId, 'company');
            }
            return updatedCompanyUser;
        }

        const user: IUserDocument | null = await this.userRepository.findUserById(userId);
        if (!user) throw new NotFoundError('This user does not exist');

        const nextBlocked = !user.isBlocked;
        const userWithUpdatedBlockStatus: IUserDocument | null = await this.userRepository.updateUser(
            userId,
            {
                isBlocked: nextBlocked,
            },
        );
        await invalidateAuthUserCache('customer', userId);
        if (nextBlocked) {
            await this.sessionService.revokeAllUserSessions(userId, 'customer');
        }
        return userWithUpdatedBlockStatus;
    };

    private createSessionTokens = async (
        user: IUserDocument | ICompanyUserDocument | IUser | ICompanyUser,
        sessionMeta?: ISessionDeviceMeta,
    ): Promise<Tokens & { deviceId: string }> => {
        const isCompanyUser = COMPANY_USER_ROLES.includes(user.role as CompanyRole);
        const userType = isCompanyUser ? 'company' : 'customer';
        const basePayload: IJwtPayload = {
            userId: user._id.toString(),
            role: user.role,
            userType,
        };

        const { sessionId, deviceId, refreshToken } = await this.sessionService.createSessionForLogin({
            userId: user._id.toString(),
            userType,
            role: user.role,
            meta: sessionMeta,
            buildRefreshToken: (sid) =>
                createJwtRefreshToken({
                    ...basePayload,
                    sessionId: sid,
                    jti: randomUUID(),
                }),
        });

        const jwtAccessToken: string = createJwtAccessToken({
            ...basePayload,
            sessionId,
        });
        const jwtRefreshToken: string =
            refreshToken ??
            createJwtRefreshToken({
                ...basePayload,
                sessionId,
                jti: randomUUID(),
            });
        return { jwtAccessToken, jwtRefreshToken, deviceId };
    };

    private sendVerificationEmail = async (name: string, email: string, otp: string): Promise<void> => {
        const emailTemplate: IEmailTemplate = getEmailVerificationTemplate(name, otp);
        await sendEmail(email, emailTemplate);
    };
}
