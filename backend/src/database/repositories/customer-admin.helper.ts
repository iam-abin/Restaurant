import { PipelineStage, Types } from 'mongoose';

export type CustomerStatusFilter = 'active' | 'blocked' | 'verified' | 'unverified';

export const buildCustomersAdminPipeline = (options: {
    search?: string;
    branchId?: string;
    status?: CustomerStatusFilter;
    customerId?: string;
    skip: number;
    limit: number;
}): PipelineStage[] => {
    const preMatch: Record<string, unknown> = {};
    if (options.customerId && Types.ObjectId.isValid(options.customerId)) {
        preMatch._id = new Types.ObjectId(options.customerId);
    }
    if (options.status === 'active') preMatch.isBlocked = { $ne: true };
    if (options.status === 'blocked') preMatch.isBlocked = true;
    if (options.status === 'verified') preMatch.isVerified = true;
    if (options.status === 'unverified') preMatch.isVerified = { $ne: true };

    if (options.search && options.search.trim()) {
        const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(escaped, 'i');
        preMatch.$or = [
            { name: regex },
            { email: regex },
            {
                $expr: {
                    $regexMatch: {
                        input: { $toString: { $ifNull: ['$phone', ''] } },
                        regex: escaped,
                        options: 'i',
                    },
                },
            },
        ];
    }

    const branchObjectId =
        options.branchId && Types.ObjectId.isValid(options.branchId)
            ? new Types.ObjectId(options.branchId)
            : null;

    return [
        ...(Object.keys(preMatch).length > 0 ? [{ $match: preMatch }] : []),
        {
            $lookup: {
                from: 'profiles',
                localField: '_id',
                foreignField: 'userId',
                as: 'profileDoc',
            },
        },
        { $unwind: { path: '$profileDoc', preserveNullAndEmptyArrays: true } },
        {
            $lookup: {
                from: 'addresses',
                localField: 'profileDoc.addressId',
                foreignField: '_id',
                as: 'addressDoc',
            },
        },
        { $unwind: { path: '$addressDoc', preserveNullAndEmptyArrays: true } },
        {
            $lookup: {
                from: 'orders',
                let: { customerId: '$_id' },
                pipeline: [
                    {
                        $match: {
                            $expr: { $eq: ['$userId', '$$customerId'] },
                            ...(branchObjectId ? { restaurantId: branchObjectId } : {}),
                        },
                    },
                    {
                        $lookup: {
                            from: 'restaurants',
                            localField: 'restaurantId',
                            foreignField: '_id',
                            as: 'branchDoc',
                        },
                    },
                    { $unwind: { path: '$branchDoc', preserveNullAndEmptyArrays: true } },
                    {
                        $lookup: {
                            from: 'company_users',
                            localField: 'branchDoc.ownerId',
                            foreignField: '_id',
                            as: 'ownerDoc',
                        },
                    },
                    { $unwind: { path: '$ownerDoc', preserveNullAndEmptyArrays: true } },
                    {
                        $project: {
                            totalAmount: 1,
                            createdAt: 1,
                            branchId: '$restaurantId',
                            branchName: {
                                $ifNull: [
                                    '$branchDoc.name',
                                    { $ifNull: ['$ownerDoc.name', 'Unknown Branch'] },
                                ],
                            },
                        },
                    },
                ],
                as: 'orderSummaries',
            },
        },
        ...(branchObjectId ? [{ $match: { 'orderSummaries.0': { $exists: true } } }] : []),
        {
            $addFields: {
                totalOrders: { $size: '$orderSummaries' },
                totalSpent: { $sum: '$orderSummaries.totalAmount' },
                lastOrderAt: { $max: '$orderSummaries.createdAt' },
                branches: {
                    $reduce: {
                        input: '$orderSummaries',
                        initialValue: [],
                        in: {
                            $cond: [
                                { $in: [{ $toString: '$$this.branchId' }, '$$value._id'] },
                                '$$value',
                                {
                                    $concatArrays: [
                                        '$$value',
                                        [
                                            {
                                                _id: { $toString: '$$this.branchId' },
                                                name: '$$this.branchName',
                                            },
                                        ],
                                    ],
                                },
                            ],
                        },
                    },
                },
            },
        },
        {
            $project: {
                _id: 1,
                name: 1,
                email: 1,
                phone: 1,
                isVerified: { $ifNull: ['$isVerified', false] },
                isBlocked: { $ifNull: ['$isBlocked', false] },
                imageUrl: '$profileDoc.imageUrl',
                address: {
                    $cond: {
                        if: { $ifNull: ['$addressDoc._id', false] },
                        then: {
                            address: '$addressDoc.address',
                            city: '$addressDoc.city',
                            country: '$addressDoc.country',
                        },
                        else: null,
                    },
                },
                totalOrders: 1,
                totalSpent: 1,
                lastOrderAt: 1,
                branches: 1,
                createdAt: 1,
            },
        },
        { $sort: { createdAt: -1, name: 1 } },
        {
            $facet: {
                totalCount: [{ $count: 'count' }],
                results: [{ $skip: options.skip }, { $limit: options.limit }],
            },
        },
    ];
};

export const buildCustomerOrdersPipeline = (options: {
    userId: string;
    branchId?: string;
    skip: number;
    limit: number;
}): PipelineStage[] => {
    const match: Record<string, unknown> = {
        userId: new Types.ObjectId(options.userId),
    };
    if (options.branchId && Types.ObjectId.isValid(options.branchId)) {
        match.restaurantId = new Types.ObjectId(options.branchId);
    }

    return [
        { $match: match },
        { $sort: { createdAt: -1 } },
        {
            $facet: {
                totalCount: [{ $count: 'count' }],
                results: [
                    { $skip: options.skip },
                    { $limit: options.limit },
                    {
                        $lookup: {
                            from: 'restaurants',
                            localField: 'restaurantId',
                            foreignField: '_id',
                            as: 'branchDoc',
                        },
                    },
                    { $unwind: { path: '$branchDoc', preserveNullAndEmptyArrays: true } },
                    {
                        $lookup: {
                            from: 'company_users',
                            localField: 'branchDoc.ownerId',
                            foreignField: '_id',
                            as: 'ownerDoc',
                        },
                    },
                    { $unwind: { path: '$ownerDoc', preserveNullAndEmptyArrays: true } },
                    {
                        $lookup: {
                            from: 'ordereditems',
                            localField: '_id',
                            foreignField: 'orderId',
                            as: 'orderedItems',
                        },
                    },
                    {
                        $lookup: {
                            from: 'menus',
                            localField: 'orderedItems.menuItemId',
                            foreignField: '_id',
                            as: 'menuDocs',
                        },
                    },
                    {
                        $project: {
                            _id: 1,
                            totalAmount: 1,
                            status: 1,
                            createdAt: 1,
                            branch: {
                                $cond: {
                                    if: { $ifNull: ['$branchDoc._id', false] },
                                    then: {
                                        _id: { $toString: '$branchDoc._id' },
                                        name: {
                                            $ifNull: [
                                                '$branchDoc.name',
                                                { $ifNull: ['$ownerDoc.name', 'Unknown Branch'] },
                                            ],
                                        },
                                        imageUrl: '$branchDoc.imageUrl',
                                    },
                                    else: null,
                                },
                            },
                            itemsCount: { $sum: '$orderedItems.quantity' },
                            items: {
                                $map: {
                                    input: '$orderedItems',
                                    as: 'oi',
                                    in: {
                                        quantity: '$$oi.quantity',
                                        price: '$$oi.price',
                                        name: {
                                            $let: {
                                                vars: {
                                                    matchedMenu: {
                                                        $arrayElemAt: [
                                                            {
                                                                $filter: {
                                                                    input: '$menuDocs',
                                                                    as: 'm',
                                                                    cond: {
                                                                        $eq: ['$$m._id', '$$oi.menuItemId'],
                                                                    },
                                                                },
                                                            },
                                                            0,
                                                        ],
                                                    },
                                                },
                                                in: { $ifNull: ['$$matchedMenu.name', 'Menu Item'] },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                ],
            },
        },
    ];
};
