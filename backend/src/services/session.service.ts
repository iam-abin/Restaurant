import { randomUUID } from 'crypto';
import { injectable } from 'tsyringe';
import { appConfig } from '../config/app-config';
import { isRedisReady, redisClient } from '../config/redis';
import { MAX_ACTIVE_SESSIONS_PER_USER, REDIS_SESSION_PREFIX } from '../constants';
import { CompanyUserRepository, SessionRepository, UserRepository } from '../database/repositories';
import { ForbiddenError, NotAuthorizedError, NotFoundError } from '../errors';
import { AuthSubjectType, ISessionDeviceMeta, ISessionSummary, UserRole } from '../types';
import { hashToken, winstonLogError } from '../utils';

export const parseDeviceName = (userAgent?: string): string => {
    const ua = (userAgent || '').trim();
    if (!ua) return 'Unknown Device';

    let browser = 'Browser';
    if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
    else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
    else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
    else if (/Firefox\//i.test(ua)) browser = 'Firefox';
    else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
    else if (/PostmanRuntime|Insomnia|curl/i.test(ua)) return 'API Client';

    let os = 'Unknown OS';
    if (/Windows/i.test(ua)) os = 'Windows';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = /iPad/i.test(ua) ? 'iPadOS' : 'iOS';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';

    return `${browser} on ${os}`;
};

@injectable()
export class SessionService {
    constructor(
        private readonly sessionRepository: SessionRepository,
        private readonly userRepository: UserRepository,
        private readonly companyUserRepository: CompanyUserRepository,
    ) {}

    private resolveTargetAccount = async (
        targetUserId: string,
    ): Promise<{
        userId: string;
        userType: AuthSubjectType;
        name: string;
        email: string;
        role: UserRole;
    }> => {
        const companyAccount = await this.companyUserRepository.findById(targetUserId);
        if (companyAccount) {
            return {
                userId: companyAccount._id.toString(),
                userType: 'company',
                name: companyAccount.name,
                email: companyAccount.email,
                role: companyAccount.role,
            };
        }

        const customerAccount = await this.userRepository.findUserById(targetUserId);
        if (customerAccount) {
            return {
                userId: customerAccount._id.toString(),
                userType: 'customer',
                name: customerAccount.name,
                email: customerAccount.email,
                role: customerAccount.role,
            };
        }

        throw new NotFoundError('User not found');
    };

    private getRedisSessionKey = (sessionId: string): string => `${REDIS_SESSION_PREFIX}:${sessionId}`;

    private cacheSession = async (sessionId: string, expiresAt: Date): Promise<void> => {
        if (!isRedisReady(redisClient)) return;
        const ttlSeconds = Math.max(Math.floor((expiresAt.getTime() - Date.now()) / 1000), 1);
        try {
            await redisClient.set(this.getRedisSessionKey(sessionId), '1', 'EX', ttlSeconds);
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)), 'Session cache set');
        }
    };

    private evictCachedSessions = async (sessionIds: string[]): Promise<void> => {
        if (sessionIds.length === 0 || !isRedisReady(redisClient)) return;
        try {
            await redisClient.del(...sessionIds.map((id) => this.getRedisSessionKey(id)));
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)), 'Session cache del');
        }
    };

    /**
     * Enforces MAX_ACTIVE_SESSIONS_PER_USER and registers a new device session.
     * Re-logins from the same browser (`deviceId`) rotate that browser's existing slot instead of consuming a 2nd slot.
     */
    public createSessionForLogin = async (params: {
        userId: string;
        userType: AuthSubjectType;
        role: UserRole;
        meta?: ISessionDeviceMeta;
        buildRefreshToken?: (sessionId: string) => string;
    }): Promise<{ sessionId: string; deviceId: string; expiresAt: Date; refreshToken?: string }> => {
        const { userId, userType, role, meta, buildRefreshToken } = params;
        const activeSessions = await this.sessionRepository.findActiveByUser(userId, userType);

        const incomingDeviceId = meta?.deviceId?.trim() || undefined;
        const sameDeviceSession = incomingDeviceId
            ? activeSessions.find((s) => s.deviceId === incomingDeviceId)
            : undefined;

        if (sameDeviceSession) {
            await this.sessionRepository.revokeBySessionId(sameDeviceSession.sessionId);
            await this.evictCachedSessions([sameDeviceSession.sessionId]);
        } else if (activeSessions.length >= MAX_ACTIVE_SESSIONS_PER_USER) {
            throw new ForbiddenError(
                `Maximum login limit of ${MAX_ACTIVE_SESSIONS_PER_USER} devices reached. Please log out from another active device first.`,
            );
        }

        const sessionId = randomUUID();
        const deviceId = incomingDeviceId || randomUUID();
        const expiresAt = new Date(Date.now() + appConfig.COOKIE_JWT_REFRESH_EXPIRY_TIME);
        const refreshToken = buildRefreshToken ? buildRefreshToken(sessionId) : undefined;
        const refreshTokenHash = refreshToken ? hashToken(refreshToken) : undefined;

        await this.sessionRepository.createSession({
            userId,
            userType,
            role,
            sessionId,
            deviceId,
            deviceName: parseDeviceName(meta?.userAgent),
            userAgent: meta?.userAgent,
            ipAddress: meta?.ipAddress,
            refreshTokenHash,
            expiresAt,
        });

        await this.cacheSession(sessionId, expiresAt);
        return { sessionId, deviceId, expiresAt, refreshToken };
    };

    /**
     * Rotates the stored refresh token hash in DB on every `/refresh` request.
     * Detects and revokes the session if an already-rotated (reused) refresh token is presented.
     */
    public rotateSessionRefreshToken = async (params: {
        sessionId?: string;
        incomingRefreshToken: string;
        buildRefreshToken: (sessionId: string) => string;
    }): Promise<{ refreshToken: string; expiresAt: Date }> => {
        const { sessionId, incomingRefreshToken, buildRefreshToken } = params;
        if (!sessionId || !incomingRefreshToken) {
            throw new NotAuthorizedError('Session has expired or been logged out. Please sign in again.');
        }

        const dbSession = await this.sessionRepository.findActiveBySessionId(sessionId);
        if (!dbSession) {
            throw new NotAuthorizedError('Session has expired or been logged out. Please sign in again.');
        }

        const incomingHash = hashToken(incomingRefreshToken);
        if (!dbSession.refreshTokenHash || dbSession.refreshTokenHash !== incomingHash) {
            // Reuse of a previously rotated refresh token or mismatched token: revoke session immediately
            await this.sessionRepository.revokeBySessionId(sessionId);
            await this.evictCachedSessions([sessionId]);
            throw new NotAuthorizedError(
                'Refresh token reuse detected or session invalid. Please sign in again.',
            );
        }

        const nextRefreshToken = buildRefreshToken(sessionId);
        const nextHash = hashToken(nextRefreshToken);
        const nextExpiresAt = new Date(Date.now() + appConfig.COOKIE_JWT_REFRESH_EXPIRY_TIME);

        const rotated = await this.sessionRepository.rotateRefreshToken(
            sessionId,
            incomingHash,
            nextHash,
            nextExpiresAt,
        );
        if (!rotated) {
            await this.sessionRepository.revokeBySessionId(sessionId);
            await this.evictCachedSessions([sessionId]);
            throw new NotAuthorizedError(
                'Refresh token reuse detected or session expired. Please sign in again.',
            );
        }

        await this.cacheSession(sessionId, nextExpiresAt);
        return { refreshToken: nextRefreshToken, expiresAt: nextExpiresAt };
    };

    /**
     * Verifies whether a session is still active (Redis fast-path with MongoDB fallback).
     */
    public validateActiveSession = async (sessionId?: string): Promise<boolean> => {
        if (!sessionId) return false;

        if (isRedisReady(redisClient)) {
            try {
                const cached = await redisClient.get(this.getRedisSessionKey(sessionId));
                if (cached === '1') {
                    return true;
                }
            } catch (error: unknown) {
                winstonLogError(
                    error instanceof Error ? error : new Error(String(error)),
                    'Session cache get',
                );
            }
        }

        const dbSession = await this.sessionRepository.findActiveBySessionId(sessionId);
        if (!dbSession) {
            return false;
        }

        await this.cacheSession(sessionId, dbSession.expiresAt);
        return true;
    };

    public touchSession = async (sessionId: string): Promise<void> => {
        await this.sessionRepository.touchSession(sessionId).catch(() => undefined);
    };

    public issueSessionRefreshTokenUpdate = async (
        sessionId: string,
        buildRefreshToken: (sid: string) => string,
    ): Promise<{ refreshToken: string; expiresAt: Date }> => {
        const dbSession = await this.sessionRepository.findActiveBySessionId(sessionId);
        if (!dbSession) {
            throw new NotAuthorizedError('Session has expired or been logged out. Please sign in again.');
        }

        const nextRefreshToken = buildRefreshToken(sessionId);
        const nextHash = hashToken(nextRefreshToken);
        const nextExpiresAt = new Date(Date.now() + appConfig.COOKIE_JWT_REFRESH_EXPIRY_TIME);

        const updated = await this.sessionRepository.updateSessionRefreshToken(
            sessionId,
            nextHash,
            nextExpiresAt,
        );
        if (!updated) {
            throw new NotAuthorizedError('Session has expired or been logged out. Please sign in again.');
        }

        await this.cacheSession(sessionId, nextExpiresAt);
        return { refreshToken: nextRefreshToken, expiresAt: nextExpiresAt };
    };

    public listUserSessions = async (
        userId: string,
        userType: AuthSubjectType,
        currentSessionId?: string,
    ): Promise<{
        sessions: ISessionSummary[];
        maxDevices: number;
        currentSessionId?: string;
    }> => {
        const docs = await this.sessionRepository.findActiveByUser(userId, userType);
        return {
            sessions: docs.map((doc) => ({
                sessionId: doc.sessionId,
                deviceId: doc.deviceId,
                deviceName: doc.deviceName,
                ipAddress: doc.ipAddress,
                lastActiveAt: doc.lastActiveAt,
                createdAt: doc.createdAt,
                expiresAt: doc.expiresAt,
                isCurrent: Boolean(currentSessionId && doc.sessionId === currentSessionId),
            })),
            maxDevices: MAX_ACTIVE_SESSIONS_PER_USER,
            currentSessionId,
        };
    };

    public revokeUserSession = async (
        userId: string,
        userType: AuthSubjectType,
        sessionId: string,
    ): Promise<void> => {
        const target = await this.sessionRepository.findActiveByUserAndSessionId(userId, userType, sessionId);
        if (!target) {
            throw new NotFoundError('Active session not found');
        }

        await this.sessionRepository.revokeBySessionId(sessionId);
        await this.evictCachedSessions([sessionId]);
    };

    public revokeSessionById = async (sessionId?: string): Promise<void> => {
        if (!sessionId) return;
        await this.sessionRepository.revokeBySessionId(sessionId);
        await this.evictCachedSessions([sessionId]);
    };

    public revokeAllUserSessions = async (userId: string, userType: AuthSubjectType): Promise<number> => {
        const revokedSessionIds = await this.sessionRepository.revokeAllForUser(userId, userType);
        await this.evictCachedSessions(revokedSessionIds);
        return revokedSessionIds.length;
    };

    public listTargetUserSessions = async (
        targetUserId: string,
        actorSessionId?: string,
    ): Promise<{
        targetUser: {
            _id: string;
            name: string;
            email: string;
            role: UserRole;
            userType: AuthSubjectType;
        };
        sessions: ISessionSummary[];
        maxDevices: number;
    }> => {
        const target = await this.resolveTargetAccount(targetUserId);
        const result = await this.listUserSessions(target.userId, target.userType, actorSessionId);
        return {
            targetUser: {
                _id: target.userId,
                name: target.name,
                email: target.email,
                role: target.role,
                userType: target.userType,
            },
            sessions: result.sessions,
            maxDevices: result.maxDevices,
        };
    };

    public revokeTargetUserSession = async (
        targetUserId: string,
        sessionId: string,
    ): Promise<{
        targetUser: {
            _id: string;
            name: string;
            email: string;
            role: UserRole;
            userType: AuthSubjectType;
        };
    }> => {
        const target = await this.resolveTargetAccount(targetUserId);
        await this.revokeUserSession(target.userId, target.userType, sessionId);
        return {
            targetUser: {
                _id: target.userId,
                name: target.name,
                email: target.email,
                role: target.role,
                userType: target.userType,
            },
        };
    };

    public revokeAllTargetUserSessions = async (
        targetUserId: string,
    ): Promise<{
        targetUser: {
            _id: string;
            name: string;
            email: string;
            role: UserRole;
            userType: AuthSubjectType;
        };
        revokedCount: number;
    }> => {
        const target = await this.resolveTargetAccount(targetUserId);
        const revokedCount = await this.revokeAllUserSessions(target.userId, target.userType);
        return {
            targetUser: {
                _id: target.userId,
                name: target.name,
                email: target.email,
                role: target.role,
                userType: target.userType,
            },
            revokedCount,
        };
    };
}
