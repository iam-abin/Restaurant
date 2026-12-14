import mongoose, { Document, Schema, Types } from 'mongoose';
import { IRole, UserRole } from '../../types';
import { omitDocFields } from '../../utils';

export interface IRoleDocument extends Document, Omit<IRole, '_id'> {
    _id: Types.ObjectId;
}

const roleSchema = new Schema<IRoleDocument>(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            enum: Object.values(UserRole),
        },
        description: {
            type: String,
            trim: true,
        },
        isSystem: {
            type: Boolean,
            required: true,
            default: true,
        },
        isActive: {
            type: Boolean,
            required: true,
            default: true,
        },
    },
    {
        timestamps: true,
        collection: 'roles',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

export const RoleModel = mongoose.model<IRoleDocument>('Role', roleSchema);
