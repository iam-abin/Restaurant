import jwt, { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { ICompanyUserDocument, IUserDocument } from '../database/models';
import { CompanyUserRepository } from '../database/repositories';
import { createSuccessResponse, verifyJwtAccessToken } from '../utils';
import { recordImpersonationAuditEvent } from '../helpers/impersonation.helper';
import { EventLogService, OtpService, SessionService, UserService } from '../services';
import {
    COMPANY_USER_ROLES,
    CompanyRole,
    IOtpToken,
    IPassword,
    ISignin,
    ISignup,
    IUser,
    CustomCookieOptions,
    IGoogleAuthCredential,
    TokenType,
    IJwtPayload,
    ISigninData,
    ISignupData,
    IOtpTokenData,
    Tokens,
} from '../types';
import { NotAuthorizedError } from '../errors';
import { appConfig } from '../config/app-config';
import { HTTP_STATUS_CODE } from '../constants';

const DEVICE_COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
const REFRESH_TOKEN_COOKIE_PATH = `${appConfig.API_PREFIX}/auth/refresh`;

@autoInjectable()
export class AuthController {
    constructor(
        // AuthController depends on UserService(So here we inject UserService to AuthController),
        // but doesn't create it(doesn't create instance of it)
        private readonly userService: UserService,
        private readonly otpService: OtpService,
        private readonly eventLogService: EventLogService,
        private readonly companyUserRepository: CompanyUserRepository,
        private readonly sessionService: SessionService,
    ) {}

    private extractSessionMeta = (req: Request) => ({
        deviceId: req.cookies?.[TokenType.DeviceId] as string | undefined,
        userAgent: req.get('user-agent'),
        ipAddress: req.ip,
    });

    private setDeviceIdCookie = (res: Response, deviceId?: string): void => {
        if (!deviceId) return;
        res.cookie(TokenType.DeviceId, deviceId, this.getCookieOptions(DEVICE_COOKIE_MAX_AGE_MS));
    };

    public signup = async (req: Request, res: Response): Promise<void> => {
        const signupData: ISignupData | null = await this.userService.signUp(req.body as ISignup);
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse(
                `An otp is send to ${signupData?.user?.email || 'email'}, Please verify`,
                signupData,
            ),
        );
    };

    public signin = async (req: Request, res: Response): Promise<void> => {
        const { user, jwtAccessToken, jwtRefreshToken, deviceId }: ISigninData =
            await this.userService.signIn(req.body as ISignin, this.extractSessionMeta(req));

        this.setTokenToCookie(res, jwtAccessToken, TokenType.JwtAccessToken);
        this.setTokenToCookie(res, jwtRefreshToken, TokenType.JwtRefreshToken);
        this.setDeviceIdCookie(res, deviceId);
        this.recordCompanySignInEvent(req, user);

        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Login success', user));
    };

    public googleAuth = async (req: Request, res: Response): Promise<void> => {
        const { user, jwtAccessToken, jwtRefreshToken, deviceId }: ISigninData =
            await this.userService.googleAuth(
                req.body as IGoogleAuthCredential,
                this.extractSessionMeta(req),
            );
        this.setTokenToCookie(res, jwtAccessToken, TokenType.JwtAccessToken);
        this.setTokenToCookie(res, jwtRefreshToken, TokenType.JwtRefreshToken);
        this.setDeviceIdCookie(res, deviceId);
        this.recordCompanySignInEvent(req, user);

        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Login success', user));
    };

    private recordCompanySignInEvent = (req: Request, user: ISigninData['user']): void => {
        if (!user || !COMPANY_USER_ROLES.includes(user.role as CompanyRole)) return;
        const branchId = 'branchId' in user && user.branchId ? String(user.branchId) : undefined;
        void this.eventLogService.recordCompanyEvent({
            userId: String(user._id),
            userName: user.name,
            userEmail: user.email,
            userRole: user.role as CompanyRole,
            branchId,
            actionType: 'COMPANY_SIGN_IN',
            resource: 'auth',
            method: req.method,
            path: req.originalUrl || '/api/v1/auth/signin',
            statusCode: HTTP_STATUS_CODE.OK,
            outcome: 'success',
            description: `Company user signed in as ${user.role}`,
            metadata: { portalRole: (req.body as Partial<ISignin>)?.role },
            ipAddress: req.ip,
            userAgent: req.get('user-agent'),
        });
    };

    public refresh = async (req: Request, res: Response): Promise<void> => {
        const jwtRefreshToken = req.cookies?.[TokenType.JwtRefreshToken] as string | undefined;

        try {
            const { jwtAccessToken, jwtRefreshToken: rotatedRefreshToken }: Tokens =
                await this.userService.jwtRefresh(jwtRefreshToken);
            this.setTokenToCookie(res, jwtAccessToken, TokenType.JwtAccessToken);
            this.setTokenToCookie(res, rotatedRefreshToken, TokenType.JwtRefreshToken);
            res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Token refreshed successfully'));
        } catch (error: unknown) {
            this.clearAuthCookies(res);
            if (error instanceof TokenExpiredError || error instanceof JsonWebTokenError) {
                throw new NotAuthorizedError(
                    'Refresh token has expired or is invalid. Please sign in again.',
                );
            }
            throw error;
        }
    };

    private setTokenToCookie = (res: Response, token: string, tokenType: TokenType): void => {
        const isAccessToken: boolean = tokenType === TokenType.JwtAccessToken;
        res.cookie(
            isAccessToken ? TokenType.JwtAccessToken : TokenType.JwtRefreshToken,
            token,
            this.getCookieOptions(
                isAccessToken
                    ? appConfig.COOKIE_JWT_ACCESS_EXPIRY_TIME
                    : appConfig.COOKIE_JWT_REFRESH_EXPIRY_TIME,
                isAccessToken ? '/' : REFRESH_TOKEN_COOKIE_PATH,
            ),
        );
    };

    private clearAuthCookies = (res: Response): void => {
        res.clearCookie(TokenType.JwtAccessToken, this.getClearCookieOptions('/'));
        res.clearCookie(TokenType.JwtRefreshToken, this.getClearCookieOptions(REFRESH_TOKEN_COOKIE_PATH));
    };

    private getClearCookieOptions = (path: string = '/'): CustomCookieOptions => ({
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path,
    });

    private getCookieOptions = (
        maxAge: number = appConfig.COOKIE_JWT_ACCESS_EXPIRY_TIME,
        path: string = '/',
    ): CustomCookieOptions => {
        return {
            httpOnly: true,
            secure: true,
            sameSite: 'none',
            maxAge,
            path,
        };
    };

    public verifyOtp = async (req: Request, res: Response): Promise<void> => {
        const { userId, otp } = req.body as Omit<IOtpToken, 'resetToken'>;
        const user: IUserDocument | null = await this.otpService.verifyOtp(userId, otp);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Otp verified successfully, Pleast login', user),
        );
    };

    public resendOtp = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.body as Pick<IOtpToken, 'userId'>;
        const otpData: IOtpTokenData = await this.otpService.resendOtp(userId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(
                `An otp is send to ${otpData?.user?.email || 'your email'}, Please verify`,
                otpData,
            ),
        );
    };

    public forgotPassword = async (req: Request, res: Response): Promise<void> => {
        const { email } = req.body as Pick<IUser, 'email'>;
        const user: IOtpTokenData | null = await this.otpService.forgotPassword(email);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(`Password reset link sent to ${email}, Please verify`, user),
        );
    };

    public verifyResetToken = async (req: Request, res: Response): Promise<void> => {
        const { resetToken } = req.body as Pick<IOtpToken, 'resetToken'>;
        const user: IUserDocument | null = await this.otpService.verifyResetToken(resetToken);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Reset Token verified successfully, Pleast Reset your password', user),
        );
    };

    public resetPassword = async (req: Request, res: Response): Promise<void> => {
        const { userId, password } = req.body as IPassword;
        const user: IUserDocument | null = await this.otpService.resetPassword(userId, password);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Password reseted successfully', user));
    };

    public blockUnblockUser = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.params;
        const { role: actorRole } = (req.currentUser ?? {}) as Partial<IJwtPayload>;
        const user: IUserDocument | ICompanyUserDocument | null = await this.userService.updateBlockStatus(
            userId,
            actorRole,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(`user ${user?.isBlocked ? 'blocked' : 'unBlocked'}  successfully`, user),
        );
    };

    public logout = async (req: Request, res: Response): Promise<void> => {
        const token = req.cookies?.[TokenType.JwtAccessToken] as string | undefined;
        if (token) {
            try {
                const decoded = jwt.decode(token) as Partial<IJwtPayload> | null;
                if (decoded?.sessionId) {
                    await this.sessionService.revokeSessionById(decoded.sessionId).catch(() => undefined);
                }
                const isCompanyUser =
                    decoded?.userId &&
                    (decoded.userType === 'company' ||
                        COMPANY_USER_ROLES.includes(decoded.role as CompanyRole));
                if (isCompanyUser && decoded.userId) {
                    const account = await this.companyUserRepository
                        .findById(decoded.userId)
                        .catch(() => null);
                    void this.eventLogService.recordCompanyEvent({
                        userId: decoded.userId,
                        userName: account?.name || decoded.userName || decoded.role || 'Company User',
                        userEmail: account?.email || decoded.userEmail,
                        userRole: (decoded.role || account?.role) as CompanyRole,
                        branchId: account?.branchId ? account.branchId.toString() : decoded.branchId,
                        actionType: 'COMPANY_LOGOUT',
                        resource: 'auth',
                        method: req.method,
                        path: req.originalUrl || '/api/v1/auth/logout',
                        statusCode: HTTP_STATUS_CODE.OK,
                        outcome: 'success',
                        description: 'Company user signed out',
                        ipAddress: req.ip,
                        userAgent: req.get('user-agent'),
                    });
                }
            } catch {
                // Never block logout on session revoke or audit log lookup errors
            }
        }

        this.clearAuthCookies(res);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Successfully logged out'));
    };

    public getSessions = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser) throw new NotAuthorizedError('Cannot access protected route');
        const userType =
            req.currentUser.userType ||
            (COMPANY_USER_ROLES.includes(req.currentUser.role as CompanyRole) ? 'company' : 'customer');
        const data = await this.sessionService.listUserSessions(
            req.currentUser.userId,
            userType,
            req.currentUser.sessionId,
        );
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Active sessions fetched', data));
    };

    public revokeSession = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser) throw new NotAuthorizedError('Cannot access protected route');
        const { sessionId } = req.params;
        const userType =
            req.currentUser.userType ||
            (COMPANY_USER_ROLES.includes(req.currentUser.role as CompanyRole) ? 'company' : 'customer');

        await this.sessionService.revokeUserSession(req.currentUser.userId, userType, sessionId);
        const revokedCurrentSession = Boolean(
            req.currentUser.sessionId && req.currentUser.sessionId === sessionId,
        );
        if (revokedCurrentSession) {
            this.clearAuthCookies(res);
        }

        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Device session logged out successfully', {
                sessionId,
                revokedCurrentSession,
            }),
        );
    };

    public logoutAllSessions = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser) throw new NotAuthorizedError('Cannot access protected route');
        const userType =
            req.currentUser.userType ||
            (COMPANY_USER_ROLES.includes(req.currentUser.role as CompanyRole) ? 'company' : 'customer');

        const revokedCount = await this.sessionService.revokeAllUserSessions(
            req.currentUser.userId,
            userType,
        );

        if (userType === 'company') {
            void this.eventLogService.recordCompanyEvent({
                userId: req.currentUser.userId,
                userName: req.currentUser.userName || req.currentUser.role,
                userEmail: req.currentUser.userEmail,
                userRole: req.currentUser.role as CompanyRole,
                branchId: req.currentUser.branchId,
                actionType: 'COMPANY_LOGOUT_ALL',
                resource: 'auth',
                method: req.method,
                path: req.originalUrl || '/api/v1/auth/logout-all',
                statusCode: HTTP_STATUS_CODE.OK,
                outcome: 'success',
                description: `Company user signed out from all ${revokedCount} active devices`,
                ipAddress: req.ip,
                userAgent: req.get('user-agent'),
            });
        }

        this.clearAuthCookies(res);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Logged out from all devices successfully', { revokedCount }),
        );
    };

    public getAdminUserSessions = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.params;
        const data = await this.sessionService.listTargetUserSessions(userId, req.currentUser?.sessionId);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('User active sessions fetched', data));
    };

    public revokeAdminUserSession = async (req: Request, res: Response): Promise<void> => {
        const { userId, sessionId } = req.params;
        const { targetUser } = await this.sessionService.revokeTargetUserSession(userId, sessionId);

        const revokedCurrentSession = Boolean(
            req.currentUser?.sessionId && req.currentUser.sessionId === sessionId,
        );
        if (revokedCurrentSession) {
            this.clearAuthCookies(res);
        }

        if (req.currentUser?.userId) {
            void this.eventLogService.recordCompanyEvent({
                userId: req.currentUser.userId,
                userName: req.currentUser.userName || req.currentUser.role,
                userEmail: req.currentUser.userEmail,
                userRole: req.currentUser.role as CompanyRole,
                branchId: req.currentUser.branchId,
                actionType: 'ADMIN_REVOKE_USER_SESSION',
                resource: 'session',
                method: req.method,
                path: req.originalUrl || `/api/v1/auth/admin/sessions/${userId}/${sessionId}`,
                statusCode: HTTP_STATUS_CODE.OK,
                outcome: 'success',
                description: `Super Admin revoked device session ${sessionId} for ${targetUser.name} (${targetUser.email})`,
                metadata: { targetUserId: targetUser._id, targetRole: targetUser.role, sessionId },
                ipAddress: req.ip,
                userAgent: req.get('user-agent'),
            });
        }

        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(`Revoked device session for ${targetUser.name}`, {
                userId: targetUser._id,
                sessionId,
                revokedCurrentSession,
            }),
        );
    };

    public logoutAllAdminUserSessions = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.params;
        const { targetUser, revokedCount } = await this.sessionService.revokeAllTargetUserSessions(userId);

        const revokedCurrentSession = Boolean(req.currentUser?.userId === targetUser._id);
        if (revokedCurrentSession) {
            this.clearAuthCookies(res);
        }

        if (req.currentUser?.userId) {
            void this.eventLogService.recordCompanyEvent({
                userId: req.currentUser.userId,
                userName: req.currentUser.userName || req.currentUser.role,
                userEmail: req.currentUser.userEmail,
                userRole: req.currentUser.role as CompanyRole,
                branchId: req.currentUser.branchId,
                actionType: 'ADMIN_REVOKE_USER_ALL_SESSIONS',
                resource: 'session',
                method: req.method,
                path: req.originalUrl || `/api/v1/auth/admin/sessions/${userId}/logout-all`,
                statusCode: HTTP_STATUS_CODE.OK,
                outcome: 'success',
                description: `Super Admin revoked all ${revokedCount} active sessions for ${targetUser.name} (${targetUser.email})`,
                metadata: {
                    targetUserId: targetUser._id,
                    targetRole: targetUser.role,
                    revokedCount,
                },
                ipAddress: req.ip,
                userAgent: req.get('user-agent'),
            });
        }

        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(`Logged out ${targetUser.name} from ${revokedCount} active device(s)`, {
                userId: targetUser._id,
                revokedCount,
                revokedCurrentSession,
            }),
        );
    };

    public impersonateCompanyUser = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser) throw new NotAuthorizedError('Cannot access protected route');
        const { userId } = req.params;
        const { user, jwtAccessToken, jwtRefreshToken } = await this.userService.impersonateCompanyUser(
            req.currentUser,
            userId,
        );

        this.setTokenToCookie(res, jwtAccessToken, TokenType.JwtAccessToken);
        this.setTokenToCookie(res, jwtRefreshToken, TokenType.JwtRefreshToken);
        recordImpersonationAuditEvent({
            eventLogService: this.eventLogService,
            req,
            actor: {
                userId: req.currentUser.userId,
                userName: req.currentUser.userName || req.currentUser.role,
                userEmail: req.currentUser.userEmail,
                userRole: req.currentUser.role as CompanyRole,
                branchId: req.currentUser.branchId,
            },
            actionType: 'COMPANY_IMPERSONATION_STARTED',
            targetId: String(user._id),
            description: `Super Admin started impersonating ${user.name} (${user.role})`,
            metadata: {
                targetUserId: String(user._id),
                targetName: user.name,
                targetEmail: user.email,
                targetRole: user.role,
            },
            defaultPath: `/api/v1/auth/admin/impersonate/${userId}`,
        });

        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse(`Now impersonating ${user.name}`, user));
    };

    public stopImpersonation = async (req: Request, res: Response): Promise<void> => {
        const accessToken = req.cookies?.[TokenType.JwtAccessToken] as string | undefined;
        if (!accessToken) throw new NotAuthorizedError('Cannot access protected route');
        let payload: IJwtPayload;
        try {
            payload = verifyJwtAccessToken(accessToken);
        } catch (err: unknown) {
            if (err instanceof TokenExpiredError) throw new NotAuthorizedError('Token has expired');
            throw new NotAuthorizedError('Invalid token');
        }

        const { user, jwtAccessToken, jwtRefreshToken, impersonatedTarget } =
            await this.userService.stopImpersonation(payload);

        this.setTokenToCookie(res, jwtAccessToken, TokenType.JwtAccessToken);
        this.setTokenToCookie(res, jwtRefreshToken, TokenType.JwtRefreshToken);
        recordImpersonationAuditEvent({
            eventLogService: this.eventLogService,
            req,
            actor: {
                userId: String(user._id),
                userName: user.name,
                userEmail: user.email,
                userRole: user.role as CompanyRole,
            },
            actionType: 'COMPANY_IMPERSONATION_ENDED',
            targetId: impersonatedTarget.userId,
            description: `Super Admin switched back from impersonating ${impersonatedTarget.name} (${impersonatedTarget.role})`,
            metadata: {
                impersonatedUserId: impersonatedTarget.userId,
                impersonatedUserName: impersonatedTarget.name,
                impersonatedUserEmail: impersonatedTarget.email,
                impersonatedUserRole: impersonatedTarget.role,
            },
            defaultPath: '/api/v1/auth/impersonation/stop',
        });

        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Switched back to Super Admin', user));
    };
}
