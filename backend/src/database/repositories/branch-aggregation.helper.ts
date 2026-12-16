import { PipelineStage, Types } from 'mongoose';
import { UserRole } from '../../types';

const buildRoleCountExpression = (role: UserRole) => ({
    $let: {
        vars: {
            matched: {
                $arrayElemAt: [
                    {
                        $filter: {
                            input: '$roleCounts',
                            as: 'rc',
                            cond: { $eq: ['$$rc._id', role] },
                        },
                    },
                    0,
                ],
            },
        },
        in: { $ifNull: ['$$matched.count', 0] },
    },
});

export const buildBranchesPaginatedPipeline = (options: {
    search?: string;
    status?: 'active' | 'blocked';
    restaurantId?: string;
    skip: number;
    limit: number;
}): PipelineStage[] => {
    const preMatch: Record<string, unknown> = {};
    if (options.restaurantId && Types.ObjectId.isValid(options.restaurantId)) {
        preMatch._id = new Types.ObjectId(options.restaurantId);
    }
    if (options.status === 'active') {
        preMatch.isBlocked = { $ne: true };
    } else if (options.status === 'blocked') {
        preMatch.isBlocked = true;
    }

    const searchRegex =
        options.search && options.search.trim()
            ? new RegExp(options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
            : null;

    return [
        ...(Object.keys(preMatch).length > 0 ? [{ $match: preMatch }] : []),
        { $lookup: { from: 'addresses', localField: 'addressId', foreignField: '_id', as: 'addressDoc' } },
        { $unwind: { path: '$addressDoc', preserveNullAndEmptyArrays: true } },
        { $lookup: { from: 'company_users', localField: 'ownerId', foreignField: '_id', as: 'ownerDoc' } },
        { $unwind: { path: '$ownerDoc', preserveNullAndEmptyArrays: true } },
        ...(searchRegex
            ? [
                  {
                      $match: {
                          $or: [
                              { name: searchRegex },
                              { 'ownerDoc.name': searchRegex },
                              { 'ownerDoc.email': searchRegex },
                              { 'addressDoc.address': searchRegex },
                              { 'addressDoc.city': searchRegex },
                              { 'addressDoc.country': searchRegex },
                          ],
                      },
                  },
              ]
            : []),
        {
            $lookup: {
                from: 'company_users',
                let: { branchObjectId: '$_id' },
                pipeline: [
                    {
                        $match: {
                            $expr: { $eq: ['$branchId', '$$branchObjectId'] },
                            role: { $in: [UserRole.BRANCH_ADMIN, UserRole.BRANCH_EXECUTIVE] },
                        },
                    },
                    { $group: { _id: '$role', count: { $sum: 1 } } },
                ],
                as: 'roleCounts',
            },
        },
        {
            $addFields: {
                branchAdminsCount: buildRoleCountExpression(UserRole.BRANCH_ADMIN),
                branchExecutivesCount: buildRoleCountExpression(UserRole.BRANCH_EXECUTIVE),
            },
        },
        {
            $project: {
                _id: 1,
                name: { $ifNull: ['$name', { $ifNull: ['$ownerDoc.name', 'Unnamed Branch'] }] },
                phone: { $ifNull: ['$phone', '$ownerDoc.phone'] },
                deliveryTime: { $ifNull: ['$deliveryTime', 30] },
                imageUrl: 1,
                isBlocked: { $ifNull: ['$isBlocked', false] },
                usesDefaultTiming: { $ifNull: ['$usesDefaultTiming', true] },
                weeklyTiming: { $ifNull: ['$weeklyTiming', []] },
                holidays: { $ifNull: ['$holidays', []] },
                createdAt: 1,
                ownerId: {
                    $cond: {
                        if: { $ifNull: ['$ownerDoc._id', false] },
                        then: {
                            _id: '$ownerDoc._id',
                            name: '$ownerDoc.name',
                            email: '$ownerDoc.email',
                            phone: '$ownerDoc.phone',
                            isBlocked: '$ownerDoc.isBlocked',
                            role: '$ownerDoc.role',
                        },
                        else: null,
                    },
                },
                addressId: {
                    $cond: {
                        if: { $ifNull: ['$addressDoc._id', false] },
                        then: {
                            _id: '$addressDoc._id',
                            address: '$addressDoc.address',
                            city: '$addressDoc.city',
                            country: '$addressDoc.country',
                        },
                        else: null,
                    },
                },
                staffCounts: {
                    branchAdmins: '$branchAdminsCount',
                    branchExecutives: '$branchExecutivesCount',
                    totalStaff: { $add: ['$branchAdminsCount', '$branchExecutivesCount'] },
                },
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
