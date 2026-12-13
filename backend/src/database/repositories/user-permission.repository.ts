import { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { AuthSubjectType, IPermission, PermissionEffect } from '../../types';
import { IUserPermissionDocument, UserPermissionModel } from '../models';

export interface UserPermissionEntry {
    permissionName: string;
    effect: PermissionEffect;
}

@singleton()
export class UserPermissionRepository {
    ensureCollection = async (): Promise<void> => {
        await UserPermissionModel.init();
    };

    findByUserId = async (userId: string): Promise<UserPermissionEntry[]> => {
        const mappings = await UserPermissionModel.find({ userId })
            .populate<{
                permissionId: Pick<IPermission, 'name' | 'isActive'> | null;
            }>('permissionId', 'name isActive')
            .lean();

        return mappings.flatMap((mapping) => {
            const permission = mapping.permissionId;
            if (!permission || !permission.isActive) return [];
            return [{ permissionName: permission.name, effect: mapping.effect }];
        });
    };

    upsertUserPermission = async (
        data: {
            userId: string;
            permissionId: string;
            effect: PermissionEffect;
            userType?: AuthSubjectType;
            assignedBy?: string;
        },
        session?: ClientSession,
    ): Promise<IUserPermissionDocument> => {
        return UserPermissionModel.findOneAndUpdate(
            { userId: data.userId, permissionId: data.permissionId },
            {
                $set: {
                    effect: data.effect,
                    ...(data.userType ? { userType: data.userType } : {}),
                    ...(data.assignedBy ? { assignedBy: data.assignedBy } : {}),
                },
            },
            { new: true, upsert: true, session },
        );
    };

    removeUserPermission = async (
        userId: string,
        permissionId: string,
        session?: ClientSession,
    ): Promise<IUserPermissionDocument | null> => {
        return UserPermissionModel.findOneAndDelete({ userId, permissionId }, { session });
    };
}
