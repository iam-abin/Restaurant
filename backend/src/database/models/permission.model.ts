import mongoose, { Document, Schema, Types } from 'mongoose';
import { IPermission } from '../../types';
import { omitDocFields } from '../../utils';

export interface IPermissionDocument extends Document, Omit<IPermission, '_id'> {
    _id: Types.ObjectId;
}

const permissionSchema = new Schema<IPermissionDocument>(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true,
            match: /^[a-z_]+(:[a-z_]+)+$/,
        },
        resource: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            index: true,
        },
        action: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
        },
        description: {
            type: String,
            trim: true,
        },
        isActive: {
            type: Boolean,
            required: true,
            default: true,
        },
    },
    {
        timestamps: true,
        collection: 'permissions',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

export const PermissionModel = mongoose.model<IPermissionDocument>('Permission', permissionSchema);
