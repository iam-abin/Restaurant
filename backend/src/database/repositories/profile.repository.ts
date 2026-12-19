import { ClientSession, PipelineStage, Types } from 'mongoose';
import { singleton } from 'tsyringe';
import { IProfileDocument, OrderModel, ProfileModel, UserModel } from '../models';
import {
    CountByMonth,
    ICustomerAdminItem,
    ICustomerAdminOrderItem,
    ICustomerAdminSummary,
    IProfile,
    ISearchProfileResult,
} from '../../types';
import {
    buildCustomerOrdersPipeline,
    buildCustomersAdminPipeline,
    CustomerStatusFilter,
} from './customer-admin.helper';

@singleton()
export class ProfileRepository {
    private readonly excludedFields: string[] = ['-createdAt', '-updatedAt', '-__v'];

    createProfile = async (
        profileData: Pick<IProfile, 'userId' | 'imageUrl'>,
        session?: ClientSession,
    ): Promise<IProfileDocument> => {
        const user: IProfileDocument[] = await ProfileModel.create([profileData], { session });
        return user[0];
    };

    findProfileByUserId = async (
        userId: string,
        session?: ClientSession | null,
    ): Promise<IProfileDocument | null> => {
        return await ProfileModel.findOne({ userId })
            .session(session!)
            .populate([
                {
                    path: 'userId',
                    select: 'name email phone',
                },
                {
                    path: 'addressId',
                    select: this.excludedFields,
                },
            ])
            .select(this.excludedFields)
            .lean<IProfileDocument | null>();
    };

    findProfiles = async (skip: number = 0, limit: number = 0): Promise<IProfileDocument[]> => {
        return await ProfileModel.find()
            .select([...this.excludedFields, '-addressId', '-isVerified'])
            .skip(skip)
            .limit(limit)
            .populate('userId', [...this.excludedFields, '-password'])
            .lean<IProfileDocument[]>();
    };

    searchProfileByName = async (
        searchText: string,
        skip: number = 0,
        limit: number = 0,
    ): Promise<ISearchProfileResult> => {
        const pipeline: PipelineStage[] = [
            // Lookup the associated user details
            {
                $lookup: {
                    from: 'users',
                    localField: 'userId',
                    foreignField: '_id',
                    as: 'userId', // Name of the field to include user details
                },
            },
            // Unwind the user details array
            {
                $unwind: {
                    path: '$userId',
                    preserveNullAndEmptyArrays: true, // Keep profiles even if no user is found
                },
            },
            // Match based on the user name
            {
                $match: {
                    'userId.name': {
                        $regex: new RegExp(searchText, 'i'), // Escape special chars and use case-insensitive flag
                    },
                },
            },
            // Project required fields
            {
                $project: {
                    _id: 1,
                    imageUrl: 1,
                    'userId._id': 1,
                    'userId.name': 1,
                    'userId.email': 1,
                    'userId.phone': 1,
                    'userId.isBlocked': 1,
                    'userId.role': 1,
                },
            },
            // Use $facet to calculate count and get paginated results
            {
                $facet: {
                    totalCount: [{ $count: 'count' }], // Count the total number of matching documents
                    results: [{ $skip: skip }, { $limit: limit }],
                },
            },
        ];

        const result = await ProfileModel.aggregate(pipeline);

        // Extract results and totalCount from the pipeline output
        const profiles = result[0]?.results || [];
        const totalCount = result[0]?.totalCount?.[0]?.count || 0;

        return { profiles, totalCount };
    };

    updateProfile = async (
        userId: string,
        updateData: Partial<IProfile>,
        session?: ClientSession,
    ): Promise<IProfileDocument | null> => {
        const fieldsToSet: Record<string, unknown> = {};
        if (updateData.addressId) {
            fieldsToSet.addressId = updateData.addressId;
        }
        if (updateData.imageUrl) {
            fieldsToSet.imageUrl = updateData.imageUrl;
        }

        return await ProfileModel.findOneAndUpdate(
            { userId },
            {
                $setOnInsert: { userId },
                ...(Object.keys(fieldsToSet).length > 0 ? { $set: fieldsToSet } : {}),
            },
            { new: true, upsert: true, setDefaultsOnInsert: true, session },
        ).populate([
            {
                path: 'userId',
                select: 'name email phone',
            },
            {
                path: 'addressId',
                select: this.excludedFields,
            },
        ]);
    };

    countProfiles = async (dateRange?: { start: Date; end: Date }): Promise<number> => {
        return await ProfileModel.countDocuments(
            dateRange ? { createdAt: { $gte: dateRange.start, $lte: dateRange.end } } : {},
        );
    };

    findProfilesCountGroupedByMonth = async (year: number): Promise<CountByMonth[]> => {
        const startOfYear = new Date(Date.UTC(year, 0, 1));
        const startOfNextYear = new Date(Date.UTC(year + 1, 0, 1));

        const pipeline: PipelineStage[] = [
            {
                $match: {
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
            {
                $sort: { month: 1 },
            },
        ];

        return await ProfileModel.aggregate(pipeline);
    };

    findCustomersAdminPaginated = async (options: {
        search?: string;
        branchId?: string;
        status?: CustomerStatusFilter;
        skip: number;
        limit: number;
    }): Promise<{
        customers: ICustomerAdminItem[];
        totalCount: number;
        summary: ICustomerAdminSummary;
    }> => {
        const [aggResult, summaryResult] = await Promise.all([
            UserModel.aggregate(buildCustomersAdminPipeline(options)),
            UserModel.aggregate<{
                totalCustomers: number;
                activeCustomers: number;
                blockedCustomers: number;
                verifiedCustomers: number;
            }>([
                {
                    $group: {
                        _id: null,
                        totalCustomers: { $sum: 1 },
                        activeCustomers: { $sum: { $cond: [{ $ne: ['$isBlocked', true] }, 1, 0] } },
                        blockedCustomers: { $sum: { $cond: [{ $eq: ['$isBlocked', true] }, 1, 0] } },
                        verifiedCustomers: { $sum: { $cond: [{ $eq: ['$isVerified', true] }, 1, 0] } },
                    },
                },
            ]),
        ]);

        const customers: ICustomerAdminItem[] = aggResult[0]?.results || [];
        const totalCount: number = aggResult[0]?.totalCount?.[0]?.count || 0;
        const summary: ICustomerAdminSummary = summaryResult[0]
            ? {
                  totalCustomers: summaryResult[0].totalCustomers,
                  activeCustomers: summaryResult[0].activeCustomers,
                  blockedCustomers: summaryResult[0].blockedCustomers,
                  verifiedCustomers: summaryResult[0].verifiedCustomers,
              }
            : { totalCustomers: 0, activeCustomers: 0, blockedCustomers: 0, verifiedCustomers: 0 };

        return { customers, totalCount, summary };
    };

    findCustomerAdminById = async (userId: string): Promise<ICustomerAdminItem | null> => {
        if (!Types.ObjectId.isValid(userId)) return null;
        const result = await UserModel.aggregate(
            buildCustomersAdminPipeline({ customerId: userId, skip: 0, limit: 1 }),
        );
        return result[0]?.results?.[0] ?? null;
    };

    findCustomerOrdersPaginated = async (options: {
        userId: string;
        branchId?: string;
        skip: number;
        limit: number;
    }): Promise<{ orders: ICustomerAdminOrderItem[]; totalCount: number }> => {
        if (!Types.ObjectId.isValid(options.userId)) {
            return { orders: [], totalCount: 0 };
        }
        const result = await OrderModel.aggregate(buildCustomerOrdersPipeline(options));
        const orders: ICustomerAdminOrderItem[] = result[0]?.results || [];
        const totalCount: number = result[0]?.totalCount?.[0]?.count || 0;
        return { orders, totalCount };
    };
}
