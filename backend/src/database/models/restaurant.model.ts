import mongoose, { Schema, Types } from 'mongoose';
import { IBranchFeatureSettings, IBranchHoliday, IDayTiming, IRestaurant } from '../../types';
import { omitDocFields } from '../../utils';
import { ICompanyUserDocument } from './company-user.model';
import { IAddressDocument } from './address.model';
import { dayTimingSubSchema } from './platform-timing.model';
import { branchFeatureSettingsSubSchema } from './platform-settings.model';

export interface IRestaurantDocument
    extends Document,
        Omit<IRestaurant, 'ownerId' | 'createdBy' | 'addressId'> {
    _id: Types.ObjectId;
    ownerId?:
        | Types.ObjectId
        | Pick<ICompanyUserDocument, 'name' | 'email' | 'phone' | 'isBlocked' | 'role'>
        | null;
    createdBy?: Types.ObjectId;
    addressId?: Types.ObjectId | IAddressDocument | null;
    isBlocked: boolean;
    usesDefaultTiming: boolean;
    weeklyTiming: IDayTiming[];
    holidays: IBranchHoliday[];
    usesDefaultFeatures: boolean;
    featureSettings?: IBranchFeatureSettings;
}

const branchHolidaySubSchema = new Schema<IBranchHoliday>(
    {
        date: {
            type: String,
            required: true,
            trim: true,
        },
        reason: {
            type: String,
            required: true,
            trim: true,
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
        },
        createdAt: {
            type: Date,
            default: Date.now,
        },
    },
    { _id: false },
);

const restaurantSchema = new Schema<IRestaurantDocument>(
    {
        name: {
            type: String,
            trim: true,
            index: true,
        },
        phone: {
            type: Number,
        },
        ownerId: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
            index: true,
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
        },
        addressId: {
            type: Schema.Types.ObjectId,
            ref: 'Address',
        },
        deliveryTime: {
            type: Number,
            default: 30,
        },
        imageUrl: {
            type: String,
            trim: true,
        },
        isBlocked: {
            type: Boolean,
            required: true,
            default: false,
            index: true,
        },
        usesDefaultTiming: {
            type: Boolean,
            required: true,
            default: true,
        },
        weeklyTiming: {
            type: [dayTimingSubSchema],
            default: [],
        },
        holidays: {
            type: [branchHolidaySubSchema],
            default: [],
        },
        usesDefaultFeatures: {
            type: Boolean,
            required: true,
            default: true,
        },
        featureSettings: {
            type: branchFeatureSettingsSubSchema,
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

export const RestaurantModel = mongoose.model<IRestaurantDocument>('Restaurant', restaurantSchema);
