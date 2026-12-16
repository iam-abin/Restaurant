import mongoose, { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { IOrder, IOrderStatusWithCounts, OrderStatus } from '../../types';
import { IOrderDocument, OrderModel } from '../models';

const PAID_FULFILLABLE_ORDER_STATUSES: OrderStatus[] = [
    OrderStatus.CONFIRMED,
    OrderStatus.PREPARING,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.DELIVERED,
];

const USER_VISIBLE_ORDER_STATUSES: OrderStatus[] = [...PAID_FULFILLABLE_ORDER_STATUSES, OrderStatus.FAILED];

@singleton()
export class OrderRepository {
    createOrder = async (orderData: IOrder, session?: mongoose.ClientSession): Promise<IOrderDocument> => {
        const order: IOrderDocument[] = await OrderModel.create([orderData], { session });
        return order[0];
    };

    deleteOrderById = async (orderId: string): Promise<void> => {
        await OrderModel.findByIdAndDelete(orderId);
    };

    findOrderByStripeSessionId = async (
        stripeSessionId: string,
        session?: ClientSession | null,
    ): Promise<IOrderDocument | null> => {
        const query = OrderModel.findOne({ stripeSessionId }).populate('restaurantId');
        if (session) {
            query.session(session);
        }
        return await query.lean<IOrderDocument | null>();
    };

    findUserOrders = async (
        userId: string,
        skip: number = 0,
        limit: number = 0,
    ): Promise<IOrderDocument[]> => {
        const userOrders = await OrderModel.aggregate([
            // Match visible paid/failed orders for the specific user (excludes abandoned pending checkouts)
            {
                $match: {
                    userId: new mongoose.Types.ObjectId(userId),
                    status: { $in: USER_VISIBLE_ORDER_STATUSES },
                },
            },

            // Lookup to populate user details
            {
                $lookup: {
                    from: 'users',
                    localField: 'userId',
                    foreignField: '_id',
                    as: 'userDetails',
                },
            },
            { $unwind: { path: '$userDetails', preserveNullAndEmptyArrays: true } },

            // Lookup for restaurant details
            {
                $lookup: {
                    from: 'restaurants',
                    localField: 'restaurantId',
                    foreignField: '_id',
                    as: 'restaurantDetails',
                },
            },
            { $unwind: { path: '$restaurantDetails', preserveNullAndEmptyArrays: true } },

            // Optional lookup for branch manager/owner contact details (without overwriting restaurantDetails)
            {
                $lookup: {
                    from: 'company_users',
                    localField: 'restaurantDetails.ownerId',
                    foreignField: '_id',
                    as: 'ownerDetails',
                },
            },
            { $unwind: { path: '$ownerDetails', preserveNullAndEmptyArrays: true } },

            // Lookup for ordered items related to this order
            {
                $lookup: {
                    from: 'ordereditems',
                    localField: '_id',
                    foreignField: 'orderId',
                    as: 'orderedItems',
                },
            },
            { $unwind: { path: '$orderedItems', preserveNullAndEmptyArrays: true } },

            // Lookup menu details
            {
                $lookup: {
                    from: 'menus',
                    localField: 'orderedItems.menuItemId',
                    foreignField: '_id',
                    as: 'menuItemDetails',
                },
            },
            { $unwind: { path: '$menuItemDetails', preserveNullAndEmptyArrays: true } },

            // Lookup to join with the Address collection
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

            // Group by Order ID to aggregate ordered items into arrays
            {
                $group: {
                    _id: '$_id',
                    restaurantDetails: { $first: '$restaurantDetails' },
                    ownerDetails: { $first: '$ownerDetails' },
                    userDetails: { $first: '$userDetails' },
                    status: { $first: '$status' },
                    totalAmount: { $first: '$totalAmount' },
                    address: { $first: '$address' },
                    orderedItems: {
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
                    },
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
                        name: '$userDetails.name',
                        email: '$userDetails.email',
                        phone: '$userDetails.phone',
                    },
                    status: 1,
                    totalAmount: 1,
                    address: {
                        _id: 1,
                        userId: 1,
                        address: 1,
                        city: 1,
                        country: 1,
                    },
                    orderedItems: 1,
                    createdAt: 1,
                },
            },

            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit },
        ]);

        return userOrders;
    };

    findRestaurantOrders = async (
        restaurantId: string,
        skip: number = 0,
        limit: number = 0,
    ): Promise<IOrderDocument[]> => {
        const restaurantOrders = await OrderModel.aggregate([
            // Match paid/active orders for this branch (excludes unpaid pending/failed/cancelled checkouts)
            {
                $match: {
                    restaurantId: new mongoose.Types.ObjectId(restaurantId),
                    status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                },
            },

            // Lookup to populate user details
            {
                $lookup: {
                    from: 'users',
                    localField: 'userId',
                    foreignField: '_id',
                    as: 'userDetails',
                },
            },
            { $unwind: { path: '$userDetails', preserveNullAndEmptyArrays: true } },

            // Lookup to populate ordered items
            {
                $lookup: {
                    from: 'ordereditems',
                    localField: '_id',
                    foreignField: 'orderId',
                    as: 'orderedItems',
                },
            },
            { $unwind: { path: '$orderedItems', preserveNullAndEmptyArrays: true } },

            // Lookup to populate menu items in orderedItems
            {
                $lookup: {
                    from: 'menus',
                    localField: 'orderedItems.menuItemId',
                    foreignField: '_id',
                    as: 'menuItemDetails',
                },
            },
            { $unwind: { path: '$menuItemDetails', preserveNullAndEmptyArrays: true } },

            // Lookup to join with the Address collection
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

            // Group ordered items by orderId
            {
                $group: {
                    _id: '$_id',
                    userDetails: { $first: '$userDetails' },
                    status: { $first: '$status' },
                    totalAmount: { $first: '$totalAmount' },
                    address: { $first: '$address' },
                    orderedItems: {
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
                    },
                    createdAt: { $first: '$createdAt' },
                },
            },

            {
                $project: {
                    _id: 1,
                    userDetails: {
                        name: '$userDetails.name',
                        email: '$userDetails.email',
                        phone: '$userDetails.phone',
                    },
                    status: 1,
                    totalAmount: 1,
                    address: {
                        _id: 1,
                        userId: 1,
                        address: 1,
                        city: 1,
                        country: 1,
                    },
                    orderedItems: 1,
                    createdAt: 1,
                },
            },

            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit },
        ]);
        return restaurantOrders;
    };

    findOrderById = async (
        orderId: string,
        session?: ClientSession | null,
    ): Promise<IOrderDocument | null> => {
        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            return null;
        }
        const query = OrderModel.findById(orderId).populate('restaurantId');
        if (session) {
            query.session(session);
        }
        return await query.lean<IOrderDocument | null>();
    };

    findLatestPendingOrderByUserAndRestaurant = async (
        userId: string,
        restaurantId: string,
    ): Promise<IOrderDocument | null> => {
        return await OrderModel.findOne({
            userId,
            restaurantId,
            status: OrderStatus.PENDING,
            paymentStatus: 'pending',
        })
            .sort({ createdAt: -1 })
            .lean<IOrderDocument | null>();
    };

    claimOrderForFulfillment = async (
        orderId: string,
        updateData: Partial<
            Pick<IOrder, 'status' | 'paymentStatus' | 'stripeSessionId' | 'stripePaymentIntentId' | 'paidAt'>
        >,
        session?: ClientSession,
    ): Promise<IOrderDocument | null> => {
        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            return null;
        }
        return await OrderModel.findOneAndUpdate(
            {
                _id: orderId,
                paymentStatus: { $ne: 'paid' },
                status: { $in: [OrderStatus.PENDING, OrderStatus.FAILED, OrderStatus.CANCELLED] },
            },
            { $set: updateData },
            { new: true, session },
        );
    };

    updateOrderStatus = async (
        orderId: string,
        status: string,
        session?: ClientSession,
    ): Promise<IOrderDocument | null> => {
        const order: IOrderDocument | null = await OrderModel.findByIdAndUpdate(
            orderId,
            { status },
            {
                new: true,
                session,
            },
        );
        return order;
    };

    updateOrderPaymentDetails = async (
        orderId: string,
        updateData: Partial<
            Pick<IOrder, 'status' | 'paymentStatus' | 'stripeSessionId' | 'stripePaymentIntentId' | 'paidAt'>
        >,
        session?: ClientSession,
    ): Promise<IOrderDocument | null> => {
        return await OrderModel.findByIdAndUpdate(orderId, { $set: updateData }, { new: true, session });
    };

    countOrderStatuses = async (restaurantId?: string): Promise<IOrderStatusWithCounts[]> => {
        const statsCounts: IOrderStatusWithCounts[] = await OrderModel.aggregate([
            // Only count paid/fulfillable orders so abandoned checkouts do not skew branch stats
            {
                $match: {
                    ...(restaurantId ? { restaurantId: new mongoose.Types.ObjectId(restaurantId) } : {}),
                    status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                },
            },
            {
                $group: {
                    _id: '$status',
                    count: { $sum: 1 },
                },
            },
            {
                $project: {
                    status: '$_id',
                    _id: 0,
                    count: 1,
                },
            },
        ]);
        return statsCounts;
    };

    // menuItemPrice
    findAllOrdersPrice = async (): Promise<number> => {
        const total = await OrderModel.aggregate([
            {
                $match: {
                    status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                },
            },
            {
                $group: {
                    _id: null,
                    totalSellPrice: {
                        $sum: '$totalAmount',
                    },
                },
            },
        ]);
        return total.length ? total[0].totalSellPrice : 0;
    };

    findRestaurantTotalOrdersPrice = async (restaurantId: string): Promise<number> => {
        const total = await OrderModel.aggregate([
            {
                $match: {
                    restaurantId: new mongoose.Types.ObjectId(restaurantId),
                    status: OrderStatus.DELIVERED,
                },
            },
            {
                $group: {
                    _id: null,
                    totalSellPrice: {
                        $sum: '$totalAmount',
                    },
                },
            },
        ]);
        return total.length ? total[0].totalSellPrice : 0;
    };

    countUserOrders = async ({ userId }: { userId: string }): Promise<number> => {
        return await OrderModel.countDocuments({
            userId,
            status: { $in: USER_VISIBLE_ORDER_STATUSES },
        });
    };

    countRestaurantOrders = async ({ restaurantId }: { restaurantId: string }): Promise<number> => {
        return await OrderModel.countDocuments({
            restaurantId,
            status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
        });
    };
}
