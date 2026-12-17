import { ClientSession, PipelineStage, Types } from 'mongoose';
import { singleton } from 'tsyringe';
import {
    CountByMonth,
    IBranchHoliday,
    IBranchListItem,
    IDayTiming,
    IRestaurant,
    ISearchFilterRestaurantResult,
    ISearchRestaurantResult,
    SearchFilterResult,
} from '../../types';
import { CompanyUserModel, IRestaurantDocument, RestaurantModel } from '../models';
import { buildBranchesPaginatedPipeline } from './branch-aggregation.helper';

@singleton()
export class RestaurantRepository {
    private readonly excludedFields: string[] = ['-createdAt', '-updatedAt', '-__v'];
    private ownerIndexChecked = false;

    ensureNonUniqueOwnerIndex = async (): Promise<void> => {
        if (this.ownerIndexChecked) return;
        this.ownerIndexChecked = true;
        try {
            const indexes = await RestaurantModel.collection.indexes();
            const uniqueOwnerIdx = indexes.find((idx) => idx.name === 'ownerId_1' && idx.unique);
            if (uniqueOwnerIdx) {
                await RestaurantModel.collection.dropIndex('ownerId_1');
            }
        } catch {
            // Collection may not exist yet; mongoose will create non-unique index on first write
        }
    };

    createRestaurant = async (
        restaurantData: Pick<IRestaurant, 'ownerId' | 'imageUrl'>,
        session?: ClientSession,
    ): Promise<IRestaurantDocument> => {
        await this.ensureNonUniqueOwnerIndex();
        const restaurant: IRestaurantDocument[] = await RestaurantModel.create([restaurantData], { session });
        return restaurant[0];
    };

    createBranch = async (
        branchData: {
            name: string;
            phone?: number;
            ownerId?: string;
            createdBy?: string;
            addressId: string;
            deliveryTime: number;
            imageUrl?: string;
            isBlocked?: boolean;
        },
        session?: ClientSession,
    ): Promise<IRestaurantDocument> => {
        await this.ensureNonUniqueOwnerIndex();
        const docs: IRestaurantDocument[] = await RestaurantModel.create([branchData], { session });
        return docs[0];
    };

    updateBranchById = async (
        restaurantId: string,
        updateData: Partial<{
            name: string;
            phone: number;
            ownerId: string;
            addressId: string;
            deliveryTime: number;
            imageUrl: string;
            isBlocked: boolean;
        }>,
        session?: ClientSession,
    ): Promise<IRestaurantDocument | null> => {
        return RestaurantModel.findByIdAndUpdate(restaurantId, updateData, {
            new: true,
            session,
        });
    };

    updateBranchTiming = async (
        restaurantId: string,
        weeklyTiming: IDayTiming[],
        usesDefaultTiming: boolean,
    ): Promise<IRestaurantDocument | null> => {
        return RestaurantModel.findByIdAndUpdate(
            restaurantId,
            {
                $set: {
                    weeklyTiming,
                    usesDefaultTiming,
                },
            },
            { new: true },
        ).lean<IRestaurantDocument | null>();
    };

    upsertBranchHoliday = async (
        restaurantId: string,
        holiday: IBranchHoliday,
    ): Promise<IRestaurantDocument | null> => {
        await RestaurantModel.updateOne(
            { _id: restaurantId },
            { $pull: { holidays: { date: holiday.date } } },
        );
        return RestaurantModel.findByIdAndUpdate(
            restaurantId,
            {
                $push: {
                    holidays: {
                        $each: [holiday],
                        $sort: { date: 1 },
                    },
                },
            },
            { new: true },
        ).lean<IRestaurantDocument | null>();
    };

    removeBranchHoliday = async (restaurantId: string, date: string): Promise<IRestaurantDocument | null> => {
        return RestaurantModel.findByIdAndUpdate(
            restaurantId,
            {
                $pull: { holidays: { date } },
            },
            { new: true },
        ).lean<IRestaurantDocument | null>();
    };

    findBranchWithDetailsById = async (restaurantId: string): Promise<IBranchListItem | null> => {
        if (!Types.ObjectId.isValid(restaurantId)) return null;
        const result = await this.findBranchesPaginated({
            restaurantId,
            skip: 0,
            limit: 1,
        });
        return result.branches[0] ?? null;
    };

    findBranchesPaginated = async (options: {
        search?: string;
        status?: 'active' | 'blocked';
        restaurantId?: string;
        skip: number;
        limit: number;
    }): Promise<{ branches: IBranchListItem[]; totalCount: number }> => {
        const pipeline = buildBranchesPaginatedPipeline(options);
        const result = await RestaurantModel.aggregate(pipeline);
        const branches: IBranchListItem[] = result[0]?.results || [];
        const totalCount: number = result[0]?.totalCount?.[0]?.count || 0;
        return { branches, totalCount };
    };

    findRestaurants = async (skip: number = 0, limit: number = 0): Promise<IRestaurantDocument[]> => {
        return await RestaurantModel.find()
            .select([...this.excludedFields, '-addressId', '-isVerified'])
            .skip(skip)
            .limit(limit)
            .populate('ownerId', [...this.excludedFields, '-password'])
            .lean<IRestaurantDocument[]>();
    };

    findRestaurantById = async (
        restaurantId: string,
        session?: ClientSession | null,
    ): Promise<IRestaurantDocument | null> => {
        return await RestaurantModel.findById(restaurantId)
            .session(session!)
            .populate([
                {
                    path: 'ownerId',
                    select: 'name email phone', // Exclude fields from ownerId
                },
                {
                    path: 'addressId',
                    select: '-createdAt -updatedAt', // Exclude fields from addressId
                },
            ])
            .select('-createdAt -updatedAt')
            .lean<IRestaurantDocument | null>(); // Exclude fields from the main restaurant document
    };

    findRestaurantByOwnerId = async (
        ownerId: string,
        session?: ClientSession | null,
    ): Promise<IRestaurantDocument | null> => {
        return await RestaurantModel.findOne({ ownerId })
            .session(session!)
            .populate({
                path: 'ownerId',
                select: this.excludedFields,
            })
            .populate({
                path: 'addressId',
                select: this.excludedFields,
            })
            .select(this.excludedFields)
            .lean<IRestaurantDocument | null>();
    };

    findRestaurantForCompanyUser = async (
        userId: string,
        session?: ClientSession | null,
    ): Promise<IRestaurantDocument | null> => {
        const staff = await CompanyUserModel.findById(userId)
            .session(session ?? null)
            .select('branchId')
            .lean();
        if (staff?.branchId) {
            const branch = await this.findRestaurantById(staff.branchId.toString(), session);
            if (branch) return branch;
        }
        return this.findRestaurantByOwnerId(userId, session);
    };

    updateRestaurant = async (
        ownerId: string,
        updatedData: Partial<Pick<IRestaurant, 'addressId' | 'deliveryTime' | 'imageUrl'>>,
        session?: ClientSession,
    ): Promise<IRestaurantDocument | null> => {
        const restaurant: IRestaurantDocument | null = await RestaurantModel.findOneAndUpdate(
            { ownerId },
            updatedData,
            {
                new: true,
                session,
            },
        );
        return restaurant;
    };

    searchRestaurants = async (
        searchText: string,
        searchQuery: string,
        selectedCuisines: string[],
        skip: number,
        limit: number,
    ): Promise<SearchFilterResult> => {
        const pipeline: PipelineStage[] = [
            // Lookup address details
            {
                $lookup: {
                    from: 'addresses',
                    localField: 'addressId',
                    foreignField: '_id',
                    as: 'address',
                },
            },
            {
                $unwind: '$address',
            },
            // Lookup owner details from company_users
            {
                $lookup: {
                    from: 'company_users',
                    localField: 'ownerId',
                    foreignField: '_id',
                    as: 'owner',
                },
            },
            {
                $unwind: {
                    path: '$owner',
                    preserveNullAndEmptyArrays: true,
                },
            },
            // Lookup ratings
            {
                $lookup: {
                    from: 'ratings',
                    localField: '_id',
                    foreignField: 'restaurantId',
                    as: 'ratings',
                },
            },
            // Calculate average rating
            {
                $addFields: {
                    rating: {
                        $cond: {
                            if: { $gt: [{ $size: '$ratings' }, 0] },
                            then: { $avg: '$ratings.rating' },
                            else: 0,
                        },
                    },
                },
            },
            // Lookup cuisines associated with the restaurant
            {
                $lookup: {
                    from: 'restaurantcuisines',
                    localField: '_id',
                    foreignField: 'restaurantId',
                    as: 'restaurantCuisines',
                },
            },
            {
                $lookup: {
                    from: 'cuisines',
                    localField: 'restaurantCuisines.cuisineId',
                    foreignField: '_id',
                    as: 'cuisines',
                },
            },
            // Match conditions
            {
                $match: {
                    isBlocked: { $ne: true },
                    $and: [
                        // Match city, country, or name based on searchText
                        {
                            $or: [
                                { 'address.city': { $regex: searchText, $options: 'i' } },
                                { 'address.country': { $regex: searchText, $options: 'i' } },
                                { name: { $regex: searchText, $options: 'i' } },
                                { 'owner.name': { $regex: searchText, $options: 'i' } },
                            ],
                        },
                        // Match searchQuery in both branch/owner name and cuisine names
                        {
                            $or: [
                                { name: { $regex: searchQuery, $options: 'i' } },
                                { 'owner.name': { $regex: searchQuery, $options: 'i' } },
                                { 'cuisines.name': { $regex: searchQuery, $options: 'i' } },
                            ],
                        },
                        // Match selected cuisines if provided
                        ...(selectedCuisines.length > 0
                            ? [
                                  {
                                      'cuisines.name': {
                                          $in: selectedCuisines,
                                      },
                                  },
                              ]
                            : []),
                    ],
                },
            },
            // Group results by restaurant to aggregate cuisines and avoid duplicates
            {
                $group: {
                    _id: '$_id',
                    restaurantName: { $first: { $ifNull: ['$name', '$owner.name'] } },
                    city: { $first: '$address.city' },
                    country: { $first: '$address.country' },
                    imageUrl: { $first: '$imageUrl' },
                    cuisines: { $first: '$cuisines.name' },
                    rating: { $first: '$rating' },
                },
            },
            // Optionally project only the required fields
            {
                $project: {
                    _id: 1,
                    restaurantName: 1,
                    city: 1,
                    country: 1,
                    imageUrl: 1,
                    rating: 1,
                    cuisines: 1,
                },
            },
            {
                $sort: { restaurantName: 1 }, // 1 for ascending, -1 for descending
            },
            // Use $facet to separate the total count and paginated results
            {
                $facet: {
                    results: [
                        { $skip: skip }, // Skip documents for pagination
                        { $limit: limit }, // Limit the number of documents returned
                    ],
                    totalCount: [
                        { $count: 'count' }, // Count the total number of matched documents
                    ],
                },
            },
        ];

        const result = await RestaurantModel.aggregate(pipeline);

        // Extract results and totalCount from the pipeline output
        const restaurants: ISearchFilterRestaurantResult[] = result[0]?.results || [];
        const totalCount: number = result[0]?.totalCount?.[0]?.count || 0;

        return { restaurants, totalCount };
    };

    // Admin will use it
    searchRestaurantByName = async (
        searchText: string,
        skip: number = 0,
        limit: number = 0,
    ): Promise<ISearchRestaurantResult> => {
        const pipeline: PipelineStage[] = [
            // Lookup the associated company user details
            {
                $lookup: {
                    from: 'company_users',
                    localField: 'ownerId',
                    foreignField: '_id',
                    as: 'ownerId', // Name of the field to include user details
                },
            },
            // Unwind the user details array
            {
                $unwind: {
                    path: '$ownerId',
                    preserveNullAndEmptyArrays: true, // Keep restaurants even if no user is found
                },
            },
            // Match based on the user name
            {
                $match: {
                    'ownerId.name': {
                        $regex: new RegExp(searchText, 'i'), // Escape special chars and use case-insensitive flag
                    },
                },
            },
            // Project required fields
            {
                $project: {
                    _id: 1,
                    imageUrl: 1,
                    'ownerId._id': 1,
                    'ownerId.name': 1,
                    'ownerId.email': 1,
                    'ownerId.phone': 1,
                    'ownerId.isBlocked': 1,
                    'ownerId.role': 1,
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

        const result = await RestaurantModel.aggregate(pipeline);

        // Extract results and totalCount from the pipeline output
        const restaurants: Pick<IRestaurantDocument, '_id' | 'imageUrl' | 'ownerId'>[] =
            result[0]?.results || [];
        const totalCount: number = result[0]?.totalCount?.[0]?.count || 0;

        return { restaurants, totalCount };
    };

    countRestaurants = async (dateRange?: { start: Date; end: Date }): Promise<number> => {
        return RestaurantModel.countDocuments(
            dateRange ? { createdAt: { $gte: dateRange.start, $lte: dateRange.end } } : {},
        );
    };

    findRestaurantsCountGroupedByMonth = async (year: number): Promise<CountByMonth[]> => {
        const startOfYear: Date = new Date(year, 0, 1); // January 1st of the given year
        const startOfNextYear: Date = new Date(year + 1, 0, 1); // January 1st of the next year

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

        return await RestaurantModel.aggregate(pipeline);
    };
}
