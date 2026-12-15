import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import {
    ISupportRequest,
    SUPPORT_PRIORITIES,
    SUPPORT_REQUEST_STATUSES,
    SUPPORT_REQUEST_TYPES,
    TICKET_CATEGORIES,
} from '../../types';
import { omitDocFields } from '../../utils';

export interface ISupportRequestDocument
    extends Document,
        Omit<ISupportRequest, '_id' | 'userId' | 'resolvedBy'> {
    _id: Types.ObjectId;
    userId?: Types.ObjectId;
    resolvedBy?: Types.ObjectId;
}

const supportRequestSchema = new Schema<ISupportRequestDocument>(
    {
        type: {
            type: String,
            enum: SUPPORT_REQUEST_TYPES,
            required: true,
            index: true,
        },
        ticketNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            index: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            index: true,
        },
        phone: {
            type: String,
            trim: true,
        },
        category: {
            type: String,
            enum: TICKET_CATEGORIES,
        },
        priority: {
            type: String,
            enum: SUPPORT_PRIORITIES,
            default: 'medium',
        },
        orderReference: {
            type: String,
            trim: true,
        },
        subject: {
            type: String,
            required: true,
            trim: true,
        },
        message: {
            type: String,
            required: true,
            trim: true,
        },
        status: {
            type: String,
            enum: SUPPORT_REQUEST_STATUSES,
            default: 'open',
            index: true,
        },
        adminNote: {
            type: String,
            trim: true,
        },
        resolvedBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
        },
        resolvedAt: {
            type: Date,
        },
    },
    {
        timestamps: true,
    },
);

supportRequestSchema.index({ type: 1, status: 1, createdAt: -1 });
supportRequestSchema.index({ userId: 1, type: 1, createdAt: -1 });

omitDocFields(supportRequestSchema, ['__v']);

export const SupportRequestModel: Model<ISupportRequestDocument> = mongoose.model<ISupportRequestDocument>(
    'SupportRequest',
    supportRequestSchema,
);
