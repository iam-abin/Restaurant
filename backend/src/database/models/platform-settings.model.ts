import mongoose, { Document, Schema, Types } from 'mongoose';
import { RAG_DEFAULT_GEMINI_MODEL } from '../../constants';
import { IBranchFeatureSettings, IPaymentMethodFlags, IPlatformFeatureSettings } from '../../types';
import { omitDocFields } from '../../utils';

export interface ILandingShowcaseSubdoc {
    bannerImages: string[];
    spotlightProductIds: Types.ObjectId[];
}

export interface IPlatformSettingsDocument extends Document {
    _id: Types.ObjectId;
    key: 'default';
    features: IPlatformFeatureSettings;
    landingShowcase?: ILandingShowcaseSubdoc;
    geminiModel?: string;
    updatedBy?: Types.ObjectId;
}

export const paymentMethodFlagsSubSchema = new Schema<IPaymentMethodFlags>(
    {
        stripe: { type: Boolean, required: true, default: true },
        cod: { type: Boolean, required: true, default: true },
    },
    { _id: false },
);

export const branchFeatureSettingsSubSchema = new Schema<IBranchFeatureSettings>(
    {
        checkoutEnabled: { type: Boolean, required: true, default: true },
        cartEnabled: { type: Boolean, required: true, default: true },
        paymentMethods: {
            type: paymentMethodFlagsSubSchema,
            required: true,
            default: () => ({ stripe: true, cod: true }),
        },
        ratingsEnabled: { type: Boolean, required: true, default: true },
    },
    { _id: false },
);

const platformFeaturesSubSchema = new Schema<IPlatformFeatureSettings>(
    {
        checkoutEnabled: { type: Boolean, required: true, default: true },
        cartEnabled: { type: Boolean, required: true, default: true },
        paymentMethods: {
            type: paymentMethodFlagsSubSchema,
            required: true,
            default: () => ({ stripe: true, cod: true }),
        },
        ratingsEnabled: { type: Boolean, required: true, default: true },
        blogsEnabled: { type: Boolean, required: true, default: true },
        supportTicketsEnabled: { type: Boolean, required: true, default: true },
        chatbotEnabled: { type: Boolean, required: true, default: true },
    },
    { _id: false },
);

const landingShowcaseSubSchema = new Schema<ILandingShowcaseSubdoc>(
    {
        bannerImages: {
            type: [{ type: String, trim: true }],
            default: [],
        },
        spotlightProductIds: {
            type: [{ type: Schema.Types.ObjectId, ref: 'Menu' }],
            default: [],
        },
    },
    { _id: false },
);

const platformSettingsSchema = new Schema<IPlatformSettingsDocument>(
    {
        key: {
            type: String,
            required: true,
            unique: true,
            default: 'default',
        },
        features: {
            type: platformFeaturesSubSchema,
            required: true,
            default: () => ({
                checkoutEnabled: true,
                cartEnabled: true,
                paymentMethods: { stripe: true, cod: true },
                ratingsEnabled: true,
                blogsEnabled: true,
                supportTicketsEnabled: true,
                chatbotEnabled: true,
            }),
        },
        landingShowcase: {
            type: landingShowcaseSubSchema,
            required: false,
            default: () => ({
                bannerImages: [],
                spotlightProductIds: [],
            }),
        },
        geminiModel: {
            type: String,
            required: true,
            trim: true,
            default: RAG_DEFAULT_GEMINI_MODEL,
        },
        updatedBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
        },
    },
    {
        timestamps: true,
        collection: 'platform_settings',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

export const PlatformSettingsModel = mongoose.model<IPlatformSettingsDocument>(
    'PlatformSettings',
    platformSettingsSchema,
);
