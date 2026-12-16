import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import { AuthSubjectType, UserRole } from '../../types';

export interface ISessionDocument extends Document {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    userType: AuthSubjectType;
    role: UserRole;
    sessionId: string;
    deviceId: string;
    deviceName: string;
    userAgent?: string;
    ipAddress?: string;
    refreshTokenHash?: string;
    isActive: boolean;
    revokedAt?: Date | null;
    lastActiveAt: Date;
    expiresAt: Date;
    createdAt: Date;
    updatedAt: Date;
}

const sessionSchema = new Schema<ISessionDocument>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            required: true,
            index: true,
        },
        userType: {
            type: String,
            enum: ['customer', 'company'],
            required: true,
        },
        role: {
            type: String,
            enum: Object.values(UserRole),
            required: true,
        },
        sessionId: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        deviceId: {
            type: String,
            required: true,
            index: true,
        },
        deviceName: {
            type: String,
            required: true,
            trim: true,
        },
        userAgent: {
            type: String,
        },
        ipAddress: {
            type: String,
        },
        refreshTokenHash: {
            type: String,
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true,
        },
        revokedAt: {
            type: Date,
            default: null,
        },
        lastActiveAt: {
            type: Date,
            default: Date.now,
        },
        expiresAt: {
            type: Date,
            required: true,
        },
    },
    {
        timestamps: true,
    },
);

// Automatically expire documents when refresh lifetime ends
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// Fast lookup for active device counts and listing per user
sessionSchema.index({ userId: 1, userType: 1, isActive: 1, expiresAt: 1 });

export const SessionModel: Model<ISessionDocument> = mongoose.model<ISessionDocument>(
    'Session',
    sessionSchema,
);
