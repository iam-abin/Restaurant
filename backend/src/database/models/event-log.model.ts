import mongoose, { Document, Schema, Types } from 'mongoose';
import { COMPANY_USER_ROLES, ICompanyEventLog } from '../../types';
import { omitDocFields } from '../../utils';

export const EVENT_LOG_RETENTION_DAYS = 7;
export const EVENT_LOG_RETENTION_SECONDS = EVENT_LOG_RETENTION_DAYS * 24 * 60 * 60;

export interface IEventLogDocument extends Document, Omit<ICompanyEventLog, '_id' | 'userId' | 'branchId'> {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    branchId?: Types.ObjectId;
}

const eventLogSchema = new Schema<IEventLogDocument>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: true,
            index: true,
        },
        userName: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        userEmail: {
            type: String,
            trim: true,
            lowercase: true,
        },
        userRole: {
            type: String,
            required: true,
            enum: COMPANY_USER_ROLES,
            index: true,
        },
        branchId: {
            type: Schema.Types.ObjectId,
            ref: 'Restaurant',
            index: true,
        },
        actionType: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        resource: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        targetId: {
            type: String,
            trim: true,
        },
        method: {
            type: String,
            required: true,
            trim: true,
        },
        path: {
            type: String,
            required: true,
            trim: true,
        },
        statusCode: {
            type: Number,
            required: true,
        },
        outcome: {
            type: String,
            required: true,
            enum: ['success', 'failure'],
            default: 'success',
            index: true,
        },
        description: {
            type: String,
            required: true,
            trim: true,
        },
        metadata: {
            type: Schema.Types.Mixed,
        },
        ipAddress: {
            type: String,
            trim: true,
        },
        userAgent: {
            type: String,
            trim: true,
        },
    },
    {
        timestamps: true,
        collection: 'event_logs',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

eventLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: EVENT_LOG_RETENTION_SECONDS });
eventLogSchema.index({ createdAt: -1 });
eventLogSchema.index({ userId: 1, createdAt: -1 });
eventLogSchema.index({ actionType: 1, createdAt: -1 });

export const EventLogModel = mongoose.model<IEventLogDocument>('EventLog', eventLogSchema);
