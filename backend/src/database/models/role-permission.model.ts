import mongoose, { Document, Schema, Types } from 'mongoose';
import { IRolePermission } from '../../types';
import { omitDocFields } from '../../utils';

export interface IRolePermissionDocument
    extends Document,
        Omit<IRolePermission, '_id' | 'roleId' | 'permissionId'> {
    _id: Types.ObjectId;
    roleId: Types.ObjectId;
    permissionId: Types.ObjectId;
}

const rolePermissionSchema = new Schema<IRolePermissionDocument>(
    {
        roleId: {
            type: Schema.Types.ObjectId,
            ref: 'Role',
            required: true,
            index: true,
        },
        permissionId: {
            type: Schema.Types.ObjectId,
            ref: 'Permission',
            required: true,
            index: true,
        },
    },
    {
        timestamps: true,
        collection: 'role_permissions',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

rolePermissionSchema.index({ roleId: 1, permissionId: 1 }, { unique: true });

export const RolePermissionModel = mongoose.model<IRolePermissionDocument>(
    'RolePermission',
    rolePermissionSchema,
);
