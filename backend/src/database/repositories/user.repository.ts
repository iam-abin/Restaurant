import { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { IUserDocument, UserModel } from '../models';
import { CountByMonth, IUser, MinMaxYears, UserRole } from '../../types';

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

    findCustomersByContact = async (contact: string): Promise<IUserDocument[]> => {
        const trimmed = contact.trim();
        if (!trimmed) return [];

        const digits = trimmed.replace(/\D/g, '');
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
            return await UserModel.find({ email: trimmed.toLowerCase() })
                .select([...this.excludedFields, '-password'])
                .lean();
        }

        if (digits.length >= 7 && digits.length <= 15) {
            const phoneCandidates = Array.from(
                new Set(
                    [Number(digits), digits.length > 10 ? Number(digits.slice(-10)) : NaN].filter((n) =>
                        Number.isFinite(n),
                    ),
                ),
            );
            if (phoneCandidates.length === 0) return [];
            return await UserModel.find({ phone: { $in: phoneCandidates } })
                .select([...this.excludedFields, '-password'])
                .lean();
        }

        return [];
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

    countCustomers = async (dateRange?: { start: Date; end: Date }): Promise<number> => {
        return UserModel.countDocuments({
            role: UserRole.USER,
            ...(dateRange ? { createdAt: { $gte: dateRange.start, $lte: dateRange.end } } : {}),
        });
    };

    findCustomersCountGroupedByMonth = async (year: number): Promise<CountByMonth[]> => {
        const startOfYear = new Date(Date.UTC(year, 0, 1));
        const startOfNextYear = new Date(Date.UTC(year + 1, 0, 1));

        return await UserModel.aggregate<CountByMonth>([
            {
                $match: {
                    role: UserRole.USER,
                    createdAt: {
                        $gte: startOfYear,
                        $lt: startOfNextYear,
                    },
                },
            },
            {
                $group: {
                    _id: { month: { $month: '$createdAt' } },
                    count: { $sum: 1 },
                },
            },
            {
                $project: {
                    month: '$_id.month',
                    count: 1,
                    _id: 0,
                },
            },
            { $sort: { month: 1 } },
        ]);
    };

    findUsersForRbac = async (search?: string): Promise<IUser[]> => {
        const filter: Record<string, unknown> = {};
        if (search && search.trim()) {
            const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            filter.$or = [{ name: regex }, { email: regex }];
        }

        return UserModel.find(filter)
            .select(['-password', '-createdAt', '-updatedAt', '-__v'])
            .sort({ name: 1 })
            .limit(100)
            .lean<IUser[]>();
    };

    migrateNonCustomersToCompanyUsers = async (
        roleIdByName: Map<string, string>,
        upsertRawCompanyUser: (doc: Record<string, unknown>) => Promise<void>,
    ): Promise<void> => {
        const legacyStaff = await UserModel.find({ role: { $ne: 'user' } }).lean();
        for (const doc of legacyStaff) {
            const rawRole = doc.role as unknown as string;
            const mappedRole = rawRole === 'restaurant' ? 'branchAdmin' : rawRole;
            const roleId = roleIdByName.get(mappedRole);
            await upsertRawCompanyUser({
                _id: doc._id,
                name: doc.name,
                email: doc.email,
                phone: doc.phone,
                password: doc.password,
                role: mappedRole,
                roleId: doc.roleId ?? roleId,
                isVerified: doc.isVerified ?? true,
                isBlocked: doc.isBlocked ?? false,
                createdAt: new Date(),
                updatedAt: new Date(),
            });
            await UserModel.deleteOne({ _id: doc._id });
        }

        const userRoleId = roleIdByName.get('user');
        if (userRoleId) {
            await UserModel.updateMany(
                { role: 'user', $or: [{ roleId: { $exists: false } }, { roleId: null }] },
                { $set: { roleId: userRoleId } },
            );
        }
    };
}
