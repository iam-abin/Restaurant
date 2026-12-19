import mongoose, { PipelineStage } from 'mongoose';
import { OrderStatus } from '../../types';

export const PAID_FULFILLABLE_ORDER_STATUSES: OrderStatus[] = [
    OrderStatus.CONFIRMED,
    OrderStatus.PREPARING,
    OrderStatus.DELIVERED,
];

export const USER_VISIBLE_ORDER_STATUSES: OrderStatus[] = [
    ...PAID_FULFILLABLE_ORDER_STATUSES,
    OrderStatus.FAILED,
];

const buildCommonOrderLookups = (includeRestaurant: boolean): PipelineStage[] => [
    {
        $lookup: {
            from: 'users',
            localField: 'userId',
            foreignField: '_id',
            as: 'userDetails',
        },
    },
    { $unwind: { path: '$userDetails', preserveNullAndEmptyArrays: true } },
    ...(includeRestaurant
        ? [
              {
                  $lookup: {
                      from: 'restaurants',
                      localField: 'restaurantId',
                      foreignField: '_id',
                      as: 'restaurantDetails',
                  },
              },
              { $unwind: { path: '$restaurantDetails', preserveNullAndEmptyArrays: true } },
              {
                  $lookup: {
                      from: 'company_users',
                      localField: 'restaurantDetails.ownerId',
                      foreignField: '_id',
                      as: 'ownerDetails',
                  },
              },
              { $unwind: { path: '$ownerDetails', preserveNullAndEmptyArrays: true } },
          ]
        : []),
    {
        $lookup: {
            from: 'ordereditems',
            localField: '_id',
            foreignField: 'orderId',
            as: 'orderedItems',
        },
    },
    { $unwind: { path: '$orderedItems', preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: 'menus',
            localField: 'orderedItems.menuItemId',
            foreignField: '_id',
            as: 'menuItemDetails',
        },
    },
    { $unwind: { path: '$menuItemDetails', preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: 'addresses',
            localField: 'addressId',
            foreignField: '_id',
            as: 'address',
        },
    },
    {
        $unwind: {
            path: '$address',
            preserveNullAndEmptyArrays: true,
        },
    },
];

const ORDERED_ITEMS_PUSH = {
    $push: {
        $cond: [
            { $ifNull: ['$orderedItems._id', false] },
            {
                name: { $ifNull: ['$menuItemDetails.name', 'Menu Item'] },
                imageUrl: { $ifNull: ['$menuItemDetails.imageUrl', ''] },
                quantity: '$orderedItems.quantity',
                price: '$orderedItems.menuItemPrice',
            },
            '$$REMOVE',
        ],
    },
};

export const buildUserOrdersPipeline = (userId: string, skip: number, limit: number): PipelineStage[] => [
    {
        $match: {
            userId: new mongoose.Types.ObjectId(userId),
            status: { $in: USER_VISIBLE_ORDER_STATUSES },
        },
    },
    ...buildCommonOrderLookups(true),
    {
        $group: {
            _id: '$_id',
            restaurantDetails: { $first: '$restaurantDetails' },
            ownerDetails: { $first: '$ownerDetails' },
            userDetails: { $first: '$userDetails' },
            customerDetails: { $first: '$customerDetails' },
            status: { $first: '$status' },
            orderType: { $first: { $ifNull: ['$orderType', 'take_home'] } },
            paymentMethod: { $first: { $ifNull: ['$paymentMethod', 'stripe'] } },
            paymentStatus: { $first: '$paymentStatus' },
            paidAt: { $first: '$paidAt' },
            cashPayerContact: { $first: '$cashPayerContact' },
            totalAmount: { $first: '$totalAmount' },
            address: { $first: '$address' },
            orderedItems: ORDERED_ITEMS_PUSH,
            createdAt: { $first: '$createdAt' },
        },
    },
    {
        $project: {
            _id: 1,
            restaurantDetails: {
                name: { $ifNull: ['$restaurantDetails.name', '$ownerDetails.name'] },
                email: '$ownerDetails.email',
                phone: { $ifNull: ['$restaurantDetails.phone', '$ownerDetails.phone'] },
            },
            userDetails: {
                name: { $ifNull: ['$customerDetails.name', '$userDetails.name'] },
                email: { $ifNull: ['$customerDetails.email', '$userDetails.email'] },
                phone: { $ifNull: ['$customerDetails.phone', '$userDetails.phone'] },
            },
            status: 1,
            orderType: 1,
            paymentMethod: 1,
            paymentStatus: 1,
            paidAt: 1,
            cashPayerContact: 1,
            totalAmount: 1,
            address: { _id: 1, userId: 1, address: 1, city: 1, country: 1 },
            orderedItems: 1,
            createdAt: 1,
        },
    },
    { $sort: { createdAt: -1 } },
    { $skip: skip },
    { $limit: limit },
];

export const buildRestaurantOrdersPipeline = (
    restaurantId: string,
    skip: number,
    limit: number,
): PipelineStage[] => [
    {
        $match: {
            restaurantId: new mongoose.Types.ObjectId(restaurantId),
            status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
        },
    },
    ...buildCommonOrderLookups(false),
    {
        $group: {
            _id: '$_id',
            userDetails: { $first: '$userDetails' },
            customerDetails: { $first: '$customerDetails' },
            status: { $first: '$status' },
            orderType: { $first: { $ifNull: ['$orderType', 'take_home'] } },
            paymentMethod: { $first: { $ifNull: ['$paymentMethod', 'stripe'] } },
            paymentStatus: { $first: '$paymentStatus' },
            paidAt: { $first: '$paidAt' },
            cashPayerContact: { $first: '$cashPayerContact' },
            totalAmount: { $first: '$totalAmount' },
            address: { $first: '$address' },
            orderedItems: ORDERED_ITEMS_PUSH,
            createdAt: { $first: '$createdAt' },
        },
    },
    {
        $project: {
            _id: 1,
            userDetails: {
                name: { $ifNull: ['$customerDetails.name', '$userDetails.name'] },
                email: { $ifNull: ['$customerDetails.email', '$userDetails.email'] },
                phone: { $ifNull: ['$customerDetails.phone', '$userDetails.phone'] },
            },
            status: 1,
            orderType: 1,
            paymentMethod: 1,
            paymentStatus: 1,
            paidAt: 1,
            cashPayerContact: 1,
            totalAmount: 1,
            address: { _id: 1, userId: 1, address: 1, city: 1, country: 1 },
            orderedItems: 1,
            createdAt: 1,
        },
    },
    { $sort: { createdAt: -1 } },
    { $skip: skip },
    { $limit: limit },
];
