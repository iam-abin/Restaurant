import { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { IPermission } from '../../types';
import { IPermissionDocument, PermissionModel } from '../models';

@singleton()
export class PermissionRepository {
    findByName = async (name: string, session?: ClientSession): Promise<IPermissionDocument | null> => {
        return PermissionModel.findOne({ name: name.toLowerCase(), isActive: true }).session(session ?? null);
    };

    findByNames = async (names: string[]): Promise<IPermissionDocument[]> => {
        return PermissionModel.find({
            name: { $in: names.map((name) => name.toLowerCase()) },
            isActive: true,
        });
    };

    findAll = async (): Promise<IPermissionDocument[]> => {
        return PermissionModel.find({}).sort({ resource: 1, action: 1 });
    };

    upsertPermission = async (
        permissionData: Omit<IPermission, '_id'>,
        session?: ClientSession,
    ): Promise<IPermissionDocument> => {
        return PermissionModel.findOneAndUpdate(
            { name: permissionData.name.toLowerCase() },
            { $setOnInsert: permissionData },
            { new: true, upsert: true, session },
        );
    };
}
