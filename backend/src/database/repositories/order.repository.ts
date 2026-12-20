import mongoose, { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { PAID_FULFILLABLE_ORDER_STATUSES, USER_VISIBLE_ORDER_STATUSES } from '../../constants';
import { IOrder, IOrderStatusWithCounts, MinMaxYears, OrderStatus, RevenueByMonth } from '../../types';
import { IOrderDocument, OrderModel } from '../models';
import { buildRestaurantOrdersPipeline, buildUserOrdersPipeline } from './order-aggregation.helper';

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
        return await OrderModel.aggregate(buildUserOrdersPipeline(userId, skip, limit));
    };

    findRestaurantOrders = async (
        restaurantId: string,
        skip: number = 0,
        limit: number = 0,
    ): Promise<IOrderDocument[]> => {
        return await OrderModel.aggregate(buildRestaurantOrdersPipeline(restaurantId, skip, limit));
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

    findPendingCashOrdersForUsers = async (
        restaurantId: string,
        userIds: string[],
    ): Promise<IOrderDocument[]> => {
        if (userIds.length === 0 || !mongoose.Types.ObjectId.isValid(restaurantId)) {
            return [];
        }
        return await OrderModel.find({
            restaurantId,
            userId: { $in: userIds },
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
        })
            .populate('userId', 'name email phone')
            .sort({ createdAt: -1 })
            .lean<IOrderDocument[]>();
    };

    claimCashOrderPayment = async (
        orderId: string,
        updateData: {
            paymentStatus: 'paid';
            paidAt: Date;
            cashCollectedBy: string;
            cashPayerContact: string;
        },
    ): Promise<IOrderDocument | null> => {
        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            return null;
        }
        return await OrderModel.findOneAndUpdate(
            {
                _id: orderId,
                paymentMethod: 'cod',
                paymentStatus: { $ne: 'paid' },
                status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
            },
            { $set: updateData },
            { new: true },
        ).lean<IOrderDocument | null>();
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

    countOrderStatuses = async (
        restaurantId?: string,
        dateRange?: { start: Date; end: Date },
    ): Promise<IOrderStatusWithCounts[]> => {
        const statsCounts: IOrderStatusWithCounts[] = await OrderModel.aggregate([
            // Only count paid/fulfillable orders so abandoned checkouts do not skew branch stats
            {
                $match: {
                    ...(restaurantId ? { restaurantId: new mongoose.Types.ObjectId(restaurantId) } : {}),
                    status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                    ...(dateRange ? { createdAt: { $gte: dateRange.start, $lte: dateRange.end } } : {}),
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
    findAllOrdersPrice = async (dateRange?: { start: Date; end: Date }): Promise<number> => {
        const total = await OrderModel.aggregate([
            {
                $match: {
                    status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                    ...(dateRange ? { createdAt: { $gte: dateRange.start, $lte: dateRange.end } } : {}),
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

    findRestaurantTotalOrdersPrice = async (
        restaurantId: string,
        dateRange?: { start: Date; end: Date },
    ): Promise<number> => {
        const total = await OrderModel.aggregate([
            {
                $match: {
                    restaurantId: new mongoose.Types.ObjectId(restaurantId),
                    status: dateRange ? { $in: PAID_FULFILLABLE_ORDER_STATUSES } : OrderStatus.DELIVERED,
                    ...(dateRange ? { createdAt: { $gte: dateRange.start, $lte: dateRange.end } } : {}),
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

    countRestaurantOrders = async ({
        restaurantId,
        dateRange,
    }: {
        restaurantId: string;
        dateRange?: { start: Date; end: Date };
    }): Promise<number> => {
        return await OrderModel.countDocuments({
            restaurantId,
            status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
            ...(dateRange ? { createdAt: { $gte: dateRange.start, $lte: dateRange.end } } : {}),
        });
    };

    findMonthlyRevenueGroupedByMonth = async (year: number): Promise<RevenueByMonth[]> => {
        const startOfYear = new Date(Date.UTC(year, 0, 1));
        const startOfNextYear = new Date(Date.UTC(year + 1, 0, 1));

        return await OrderModel.aggregate<RevenueByMonth>([
            {
                $match: {
                    status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                    createdAt: {
                        $gte: startOfYear,
                        $lt: startOfNextYear,
                    },
                },
            },
            {
                $group: {
                    _id: { month: { $month: '$createdAt' } },
                    revenue: { $sum: '$totalAmount' },
                    ordersCount: { $sum: 1 },
                },
            },
            {
                $project: {
                    _id: 0,
                    month: '$_id.month',
                    revenue: { $round: ['$revenue', 2] },
                    ordersCount: 1,
                },
            },
            { $sort: { month: 1 } },
        ]);
    };

    findOrderMinMaxYears = async (): Promise<MinMaxYears> => {
        const result = await OrderModel.aggregate<MinMaxYears>([
            {
                $match: {
                    status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                },
            },
            {
                $group: {
                    _id: null,
                    minYear: { $min: { $year: '$createdAt' } },
                    maxYear: { $max: { $year: '$createdAt' } },
                },
            },
            {
                $project: {
                    _id: 0,
                    minYear: 1,
                    maxYear: 1,
                },
            },
        ]);

        return result.length > 0 ? result[0] : { minYear: null, maxYear: null };
    };
}
