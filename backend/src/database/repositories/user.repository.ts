import { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { IUserDocument, UserModel } from '../models';
import { IUser, MinMaxYears } from '../../types';

@singleton()
export class UserRepository {
    private readonly excludedFields: string[] = ['-createdAt', '-updatedAt'];

    createUser = async (userData: Partial<IUser>, session?: ClientSession): Promise<IUserDocument> => {
        const user: IUserDocument[] = await UserModel.create([userData], { session });
        return user[0];
    };

    findUserByEmail = async (email: string, session?: ClientSession | null): Promise<IUser | null> => {
        return await UserModel.findOne({ email })
            .session(session!)
            .select([...this.excludedFields])
            .lean<IUser>();
    };

    findUserById = async (userId: string, session?: ClientSession | null): Promise<IUserDocument | null> => {
        return await UserModel.findById(userId)
            .session(session!)
            .select([...this.excludedFields, '-password'])
            .lean();
    };

    updateUser = async (
        userId: string,
        updateData: Partial<IUser>,
        session?: ClientSession,
    ): Promise<IUserDocument | null> => {
        return await UserModel.findByIdAndUpdate(userId, updateData, { new: true, session }).select(
            this.excludedFields,
        );
    };

    findMinMaxYears = async (): Promise<MinMaxYears> => {
        const result = await UserModel.aggregate([
            {
                $group: {
                    _id: null, // Group all documents together
                    minYear: { $min: { $year: '$createdAt' } }, // Get the minimum year
                    maxYear: { $max: { $year: '$createdAt' } }, // Get the maximum year
                },
            },
            {
                $project: {
                    _id: 0, // Exclude the _id field from the result
                    minYear: 1,
                    maxYear: 1,
                },
            },
        ]);

        return result.length > 0 ? result[0] : { minYear: null, maxYear: null };
    };

    findUsersForRbac = async (search?: string, role?: string): Promise<IUser[]> => {
        const filter: Record<string, unknown> = {};
        if (role) {
            filter.role = role;
        }
        if (search && search.trim()) {
            const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            filter.$or = [{ name: regex }, { email: regex }];
        }

        return UserModel.find(filter)
            .select(['-password', '-createdAt', '-updatedAt', '-__v'])
            .sort({ role: 1, name: 1 })
            .limit(100)
            .lean<IUser[]>();
    };

    migrateLegacyRolesAndBackfillRoleIds = async (roleIdByName: Map<string, string>): Promise<void> => {
        // Migrate legacy 'restaurant' role to 'branchAdmin' if any exist in DB
        await UserModel.updateMany(
            { role: 'restaurant' as unknown as string },
            { $set: { role: 'branchAdmin' } },
        );

        for (const [roleName, roleId] of roleIdByName.entries()) {
            await UserModel.updateMany(
                { role: roleName, $or: [{ roleId: { $exists: false } }, { roleId: null }] },
                { $set: { roleId } },
            );
        }
    };
}
