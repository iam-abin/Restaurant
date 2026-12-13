import mongoose, { Document, Schema, Types } from 'mongoose';
import { omitDocFields } from '../../utils';

export interface IBranchMenuOverrideDocument extends Document {
    _id: Types.ObjectId;
    restaurantId: Types.ObjectId;
    menuItemId: Types.ObjectId;
    isClosed: boolean;
    updatedBy?: Types.ObjectId;
}

const branchMenuOverrideSchema = new Schema<IBranchMenuOverrideDocument>(
    {
        restaurantId: {
            type: Schema.Types.ObjectId,
            ref: 'Restaurant',
            required: true,
            index: true,
        },
        menuItemId: {
            type: Schema.Types.ObjectId,
            ref: 'Menu',
            required: true,
            index: true,
        },
        isClosed: {
            type: Boolean,
            required: true,
            default: false,
        },
        updatedBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
        },
    },
    {
        timestamps: true,
        collection: 'branch_menu_overrides',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

branchMenuOverrideSchema.index({ restaurantId: 1, menuItemId: 1 }, { unique: true });

export const BranchMenuOverrideModel = mongoose.model<IBranchMenuOverrideDocument>(
    'BranchMenuOverride',
    branchMenuOverrideSchema,
);
