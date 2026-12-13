import mongoose, { Document, Schema, Types } from 'mongoose';
import { IUserPermission, PermissionEffect } from '../../types';
import { omitDocFields } from '../../utils';

export interface IUserPermissionDocument
    extends Document,
        Omit<IUserPermission, '_id' | 'userId' | 'permissionId' | 'assignedBy'> {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    permissionId: Types.ObjectId;
    assignedBy?: Types.ObjectId;
}

const userPermissionSchema = new Schema<IUserPermissionDocument>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        permissionId: {
            type: Schema.Types.ObjectId,
            ref: 'Permission',
            required: true,
            index: true,
        },
        effect: {
            type: String,
            enum: ['allow', 'deny'] satisfies PermissionEffect[],
            required: true,
            default: 'allow',
        },
        userType: {
            type: String,
            enum: ['customer', 'company'],
        },
        assignedBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
        },
    },
    {
        timestamps: true,
        collection: 'user_permissions',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

userPermissionSchema.index({ userId: 1, permissionId: 1 }, { unique: true });

export const UserPermissionModel = mongoose.model<IUserPermissionDocument>(
    'UserPermission',
    userPermissionSchema,
);
