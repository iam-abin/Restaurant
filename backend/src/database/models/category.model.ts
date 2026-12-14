import mongoose, { Document, Schema, Types } from 'mongoose';
import { omitDocFields } from '../../utils';

export interface ICategoryDocument extends Document {
    _id: Types.ObjectId;
    name: string;
    slug: string;
    description?: string;
    parentId?: Types.ObjectId | null;
    isActive: boolean;
}

const categorySchema = new Schema<ICategoryDocument>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        slug: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
        },
        description: {
            type: String,
            trim: true,
        },
        parentId: {
            type: Schema.Types.ObjectId,
            ref: 'Category',
            default: null,
            index: true,
        },
        isActive: {
            type: Boolean,
            required: true,
            default: true,
            index: true,
        },
    },
    {
        timestamps: true,
        collection: 'categories',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

categorySchema.index({ slug: 1, parentId: 1 }, { unique: true });

export const CategoryModel = mongoose.model<ICategoryDocument>('Category', categorySchema);
