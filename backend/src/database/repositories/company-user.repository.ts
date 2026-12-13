import { ClientSession, Types } from 'mongoose';
import { singleton } from 'tsyringe';
import { ICompanyUser } from '../../types';
import { CompanyUserModel, ICompanyUserDocument } from '../models';

@singleton()
export class CompanyUserRepository {
    private readonly excludedFields: string[] = ['-createdAt', '-updatedAt', '-__v'];

    ensureCollection = async (): Promise<void> => {
        await CompanyUserModel.init();
    };

    upsertRawCompanyUser = async (doc: Record<string, unknown>): Promise<void> => {
        await CompanyUserModel.collection.updateOne(
            { _id: doc._id as never },
            { $setOnInsert: doc },
            { upsert: true },
        );
    };

    createCompanyUser = async (
        userData: Partial<ICompanyUser>,
        session?: ClientSession,
    ): Promise<ICompanyUserDocument> => {
        const users: ICompanyUserDocument[] = await CompanyUserModel.create([userData], { session });
        return users[0];
    };

    findByEmail = async (email: string, session?: ClientSession | null): Promise<ICompanyUser | null> => {
        return CompanyUserModel.findOne({ email: email.toLowerCase() })
            .session(session ?? null)
            .select(this.excludedFields)
            .lean<ICompanyUser | null>();
    };

    findOneByRole = async (role: string): Promise<ICompanyUser | null> => {
        return CompanyUserModel.findOne({ role })
            .select(['-password', ...this.excludedFields])
            .lean<ICompanyUser | null>();
    };

    findById = async (
        userId: string,
        session?: ClientSession | null,
    ): Promise<ICompanyUserDocument | null> => {
        return CompanyUserModel.findById(userId)
            .session(session ?? null)
            .select([...this.excludedFields, '-password'])
            .lean<ICompanyUserDocument | null>();
    };

    updateCompanyUser = async (
        userId: string,
        updateData: Partial<ICompanyUser>,
        session?: ClientSession,
    ): Promise<ICompanyUserDocument | null> => {
        return CompanyUserModel.findByIdAndUpdate(userId, updateData, { new: true, session }).select([
            ...this.excludedFields,
            '-password',
        ]);
    };

    findAllCompanyUsers = async (options?: {
        search?: string;
        role?: string;
        roles?: readonly string[];
        branchId?: string;
    }): Promise<ICompanyUser[]> => {
        const filter: Record<string, unknown> = {};
        if (options?.role) {
            filter.role = options.role;
        } else if (options?.roles?.length) {
            filter.role = { $in: options.roles };
        }
        if (options?.branchId) {
            filter.branchId = options.branchId;
        }
        if (options?.search && options.search.trim()) {
            const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            filter.$or = [{ name: regex }, { email: regex }];
        }

        return CompanyUserModel.find(filter)
            .select(['-password', ...this.excludedFields])
            .sort({ role: 1, name: 1 })
            .limit(100)
            .lean<ICompanyUser[]>();
    };

    findCompanyUsersPaginated = async (options: {
        search?: string;
        role?: string;
        roles?: readonly string[];
        branchId?: string;
        skip: number;
        limit: number;
    }): Promise<{
        users: ICompanyUser[];
        totalCount: number;
        countsByRole: Record<string, number>;
    }> => {
        const baseMatch: Record<string, unknown> = {};
        if (options.branchId) {
            baseMatch.branchId = options.branchId;
        }
        if (options.roles?.length && !options.role) {
            baseMatch.role = { $in: [...options.roles] };
        }
        if (options.search && options.search.trim()) {
            const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            baseMatch.$or = [{ name: regex }, { email: regex }];
        }

        const listMatch: Record<string, unknown> = { ...baseMatch };
        if (options.role) {
            listMatch.role = options.role;
        }

        const countsFilter: Record<string, unknown> = {};
        if (options.branchId && Types.ObjectId.isValid(options.branchId)) {
            countsFilter.branchId = new Types.ObjectId(options.branchId);
        }

        const [users, totalCount, groupedCounts] = await Promise.all([
            CompanyUserModel.find(listMatch)
                .select(['-password', ...this.excludedFields])
                .sort({ createdAt: -1, name: 1 })
                .skip(options.skip)
                .limit(options.limit)
                .lean<ICompanyUser[]>(),
            CompanyUserModel.countDocuments(listMatch),
            CompanyUserModel.aggregate<{ _id: string; count: number }>([
                ...(Object.keys(countsFilter).length > 0 ? [{ $match: countsFilter }] : []),
                { $group: { _id: '$role', count: { $sum: 1 } } },
            ]),
        ]);

        const countsByRole: Record<string, number> = {};
        for (const row of groupedCounts) {
            countsByRole[row._id] = row.count;
        }

        return { users, totalCount, countsByRole };
    };
}
