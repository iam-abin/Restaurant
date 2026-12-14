import { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { IRole, UserRole } from '../../types';
import { IRoleDocument, RoleModel } from '../models';

@singleton()
export class RoleRepository {
    findByName = async (name: UserRole | string, session?: ClientSession): Promise<IRoleDocument | null> => {
        return RoleModel.findOne({ name, isActive: true }).session(session ?? null);
    };

    findAll = async (): Promise<IRoleDocument[]> => {
        return RoleModel.find({}).sort({ name: 1 });
    };

    upsertRole = async (
        roleData: Pick<IRole, 'name' | 'description' | 'isSystem' | 'isActive'>,
        session?: ClientSession,
    ): Promise<IRoleDocument> => {
        return RoleModel.findOneAndUpdate(
            { name: roleData.name },
            { $setOnInsert: roleData },
            { new: true, upsert: true, session },
        );
    };
}
