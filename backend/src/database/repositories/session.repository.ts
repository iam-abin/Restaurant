import { injectable } from 'tsyringe';
import { ISessionDocument, SessionModel } from '../models';
import { AuthSubjectType, UserRole } from '../../types';

export interface CreateSessionInput {
    userId: string;
    userType: AuthSubjectType;
    role: UserRole;
    sessionId: string;
    deviceId: string;
    deviceName: string;
    userAgent?: string;
    ipAddress?: string;
    refreshTokenHash?: string;
    expiresAt: Date;
}

@injectable()
export class SessionRepository {
    public createSession = async (data: CreateSessionInput): Promise<ISessionDocument> => {
        return SessionModel.create({
            ...data,
            isActive: true,
            revokedAt: null,
            lastActiveAt: new Date(),
        });
    };

    public findActiveByUser = async (
        userId: string,
        userType: AuthSubjectType,
    ): Promise<ISessionDocument[]> => {
        return SessionModel.find({
            userId,
            userType,
            isActive: true,
            expiresAt: { $gt: new Date() },
        })
            .sort({ lastActiveAt: -1, createdAt: -1 })
            .exec();
    };

    public findActiveBySessionId = async (sessionId: string): Promise<ISessionDocument | null> => {
        return SessionModel.findOne({
            sessionId,
            isActive: true,
            expiresAt: { $gt: new Date() },
        }).exec();
    };

    public findActiveByUserAndSessionId = async (
        userId: string,
        userType: AuthSubjectType,
        sessionId: string,
    ): Promise<ISessionDocument | null> => {
        return SessionModel.findOne({
            userId,
            userType,
            sessionId,
            isActive: true,
            expiresAt: { $gt: new Date() },
        }).exec();
    };

    public touchSession = async (sessionId: string): Promise<void> => {
        await SessionModel.updateOne(
            { sessionId, isActive: true },
            { $set: { lastActiveAt: new Date() } },
        ).exec();
    };

    public rotateRefreshToken = async (
        sessionId: string,
        expectedRefreshTokenHash: string,
        nextRefreshTokenHash: string,
        nextExpiresAt: Date,
    ): Promise<ISessionDocument | null> => {
        return SessionModel.findOneAndUpdate(
            {
                sessionId,
                isActive: true,
                refreshTokenHash: expectedRefreshTokenHash,
                expiresAt: { $gt: new Date() },
            },
            {
                $set: {
                    refreshTokenHash: nextRefreshTokenHash,
                    expiresAt: nextExpiresAt,
                    lastActiveAt: new Date(),
                },
            },
            { new: true },
        ).exec();
    };

    public updateSessionRefreshToken = async (
        sessionId: string,
        nextRefreshTokenHash: string,
        nextExpiresAt: Date,
    ): Promise<ISessionDocument | null> => {
        return SessionModel.findOneAndUpdate(
            {
                sessionId,
                isActive: true,
                expiresAt: { $gt: new Date() },
            },
            {
                $set: {
                    refreshTokenHash: nextRefreshTokenHash,
                    expiresAt: nextExpiresAt,
                    lastActiveAt: new Date(),
                },
            },
            { new: true },
        ).exec();
    };

    public revokeBySessionId = async (sessionId: string): Promise<boolean> => {
        const result = await SessionModel.updateOne(
            { sessionId, isActive: true },
            { $set: { isActive: false, revokedAt: new Date() } },
        ).exec();
        return result.modifiedCount > 0;
    };

    public revokeAllForUser = async (userId: string, userType: AuthSubjectType): Promise<string[]> => {
        const activeSessions = await SessionModel.find(
            { userId, userType, isActive: true },
            { sessionId: 1 },
        ).lean();

        const sessionIds = activeSessions.map((doc) => doc.sessionId);
        if (sessionIds.length === 0) return [];

        await SessionModel.updateMany(
            { userId, userType, isActive: true },
            { $set: { isActive: false, revokedAt: new Date() } },
        ).exec();

        return sessionIds;
    };
}
