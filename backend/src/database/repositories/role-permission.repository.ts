import { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { IPermission } from '../../types';
import { IRolePermissionDocument, RolePermissionModel } from '../models';

@singleton()
export class RolePermissionRepository {
    findPermissionsByRoleId = async (roleId: string): Promise<string[]> => {
        const mappings = await RolePermissionModel.find({ roleId })
            .populate<{
                permissionId: Pick<IPermission, 'name' | 'isActive'> | null;
            }>('permissionId', 'name isActive')
            .lean();

        return mappings.flatMap((mapping) => {
            const permission = mapping.permissionId;
            return permission && permission.isActive ? [permission.name] : [];
        });
    };

    assignPermission = async (
        roleId: string,
        permissionId: string,
        session?: ClientSession,
    ): Promise<IRolePermissionDocument> => {
        return RolePermissionModel.findOneAndUpdate(
            { roleId, permissionId },
            { $setOnInsert: { roleId, permissionId } },
            { new: true, upsert: true, session },
        );
    };

    removePermission = async (
        roleId: string,
        permissionId: string,
        session?: ClientSession,
    ): Promise<IRolePermissionDocument | null> => {
        return RolePermissionModel.findOneAndDelete({ roleId, permissionId }, { session });
    };

    countByRoleId = async (roleId: string): Promise<number> => {
        return RolePermissionModel.countDocuments({ roleId });
    };

    replaceRolePermissions = async (
        roleId: string,
        permissionIds: string[],
        session?: ClientSession,
    ): Promise<void> => {
        await RolePermissionModel.deleteMany({ roleId }, { session });
        if (permissionIds.length === 0) return;

        const docs = permissionIds.map((permissionId) => ({ roleId, permissionId }));
        await RolePermissionModel.insertMany(docs, { session });
    };
}
