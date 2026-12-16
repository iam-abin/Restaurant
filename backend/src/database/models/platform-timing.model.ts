import mongoose, { Document, Schema, Types } from 'mongoose';
import { DAYS_OF_WEEK, IDayTiming } from '../../types';
import { omitDocFields } from '../../utils';

export interface IPlatformTimingDocument extends Document {
    _id: Types.ObjectId;
    key: 'default';
    weeklyTiming: IDayTiming[];
    updatedBy?: Types.ObjectId;
}

export const dayTimingSubSchema = new Schema<IDayTiming>(
    {
        day: {
            type: String,
            required: true,
            enum: DAYS_OF_WEEK,
        },
        isOpen: {
            type: Boolean,
            required: true,
            default: true,
        },
        openTime: {
            type: String,
            required: true,
            default: '09:00',
        },
        closeTime: {
            type: String,
            required: true,
            default: '22:00',
        },
    },
    { _id: false },
);

const platformTimingSchema = new Schema<IPlatformTimingDocument>(
    {
        key: {
            type: String,
            required: true,
            unique: true,
            default: 'default',
        },
        weeklyTiming: {
            type: [dayTimingSubSchema],
            required: true,
            default: [],
        },
        updatedBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform: omitDocFields,
        },
    },
);

export const PlatformTimingModel = mongoose.model<IPlatformTimingDocument>(
    'PlatformTiming',
    platformTimingSchema,
);
