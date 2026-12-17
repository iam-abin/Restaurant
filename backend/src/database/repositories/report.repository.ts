import { singleton } from 'tsyringe';
import { OrderModel, RestaurantModel, UserModel } from '../models';
import { IAdminReportSummary, IReportBranchRow, IReportOrderRow, OrderStatus, UserRole } from '../../types';
import { PAID_FULFILLABLE_ORDER_STATUSES } from './order-aggregation.helper';
import { RawBucketCount, ResolvedReportRange } from '../../helpers/report-range.helper';

const MAX_REPORT_ORDER_ROWS = 2000;

@singleton()
export class ReportRepository {
    private buildDateBucketExpression = (
        groupBy: 'hour' | 'day' | 'month',
        tzOffsetMinutes: number,
    ): Record<string, unknown> => {
        // Shift createdAt by (-tzOffsetMinutes) so $dateToString formats local calendar/hour buckets
        const shiftedDate =
            tzOffsetMinutes !== 0 ? { $subtract: ['$createdAt', tzOffsetMinutes * 60 * 1000] } : '$createdAt';
        const format = groupBy === 'hour' ? '%H' : groupBy === 'month' ? '%Y-%m' : '%Y-%m-%d';
        return { $dateToString: { format, date: shiftedDate } };
    };

    getAdminReportAggregations = async (
        range: ResolvedReportRange,
    ): Promise<{
        summary: IAdminReportSummary;
        orderBuckets: RawBucketCount[];
        customerBuckets: RawBucketCount[];
        branchBuckets: RawBucketCount[];
        branchBreakdown: IReportBranchRow[];
        orders: IReportOrderRow[];
    }> => {
        const createdAtFilter = { $gte: range.start, $lte: range.end };
        const bucketExpr = this.buildDateBucketExpression(range.groupBy, range.tzOffsetMinutes);

        const [
            orderSummaryRows,
            inactiveCount,
            orderBuckets,
            customerCount,
            customerBuckets,
            branchCount,
            branchBuckets,
            branchBreakdown,
            rawOrders,
        ] = await Promise.all([
            OrderModel.aggregate<{
                totalOrders: number;
                totalRevenue: number;
                deliveredOrders: number;
                stripeOrders: number;
                stripeRevenue: number;
                codOrders: number;
                codRevenue: number;
            }>([
                {
                    $match: {
                        createdAt: createdAtFilter,
                        status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                    },
                },
                {
                    $group: {
                        _id: null,
                        totalOrders: { $sum: 1 },
                        totalRevenue: { $sum: '$totalAmount' },
                        deliveredOrders: {
                            $sum: { $cond: [{ $eq: ['$status', OrderStatus.DELIVERED] }, 1, 0] },
                        },
                        stripeOrders: {
                            $sum: { $cond: [{ $eq: ['$paymentMethod', 'cod'] }, 0, 1] },
                        },
                        stripeRevenue: {
                            $sum: { $cond: [{ $eq: ['$paymentMethod', 'cod'] }, 0, '$totalAmount'] },
                        },
                        codOrders: {
                            $sum: { $cond: [{ $eq: ['$paymentMethod', 'cod'] }, 1, 0] },
                        },
                        codRevenue: {
                            $sum: { $cond: [{ $eq: ['$paymentMethod', 'cod'] }, '$totalAmount', 0] },
                        },
                    },
                },
            ]),
            OrderModel.countDocuments({
                createdAt: createdAtFilter,
                status: { $in: [OrderStatus.CANCELLED, OrderStatus.FAILED] },
            }),
            OrderModel.aggregate<RawBucketCount>([
                {
                    $match: {
                        createdAt: createdAtFilter,
                        status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                    },
                },
                {
                    $group: {
                        _id: bucketExpr,
                        orders: { $sum: 1 },
                        revenue: { $sum: '$totalAmount' },
                    },
                },
                {
                    $project: {
                        _id: 0,
                        bucket: '$_id',
                        orders: 1,
                        revenue: { $round: ['$revenue', 2] },
                    },
                },
            ]),
            UserModel.countDocuments({ createdAt: createdAtFilter, role: UserRole.USER }),
            UserModel.aggregate<RawBucketCount>([
                { $match: { createdAt: createdAtFilter, role: UserRole.USER } },
                { $group: { _id: bucketExpr, count: { $sum: 1 } } },
                { $project: { _id: 0, bucket: '$_id', count: 1 } },
            ]),
            RestaurantModel.countDocuments({ createdAt: createdAtFilter }),
            RestaurantModel.aggregate<RawBucketCount>([
                { $match: { createdAt: createdAtFilter } },
                { $group: { _id: bucketExpr, count: { $sum: 1 } } },
                { $project: { _id: 0, bucket: '$_id', count: 1 } },
            ]),
            OrderModel.aggregate<IReportBranchRow>([
                {
                    $match: {
                        createdAt: createdAtFilter,
                        status: { $in: PAID_FULFILLABLE_ORDER_STATUSES },
                    },
                },
                {
                    $group: {
                        _id: '$restaurantId',
                        ordersCount: { $sum: 1 },
                        deliveredCount: {
                            $sum: { $cond: [{ $eq: ['$status', OrderStatus.DELIVERED] }, 1, 0] },
                        },
                        stripeRevenue: {
                            $sum: { $cond: [{ $eq: ['$paymentMethod', 'cod'] }, 0, '$totalAmount'] },
                        },
                        codRevenue: {
                            $sum: { $cond: [{ $eq: ['$paymentMethod', 'cod'] }, '$totalAmount', 0] },
                        },
                        revenue: { $sum: '$totalAmount' },
                    },
                },
                {
                    $lookup: {
                        from: 'restaurants',
                        localField: '_id',
                        foreignField: '_id',
                        as: 'restaurant',
                    },
                },
                { $unwind: { path: '$restaurant', preserveNullAndEmptyArrays: true } },
                {
                    $project: {
                        _id: 0,
                        restaurantId: { $toString: '$_id' },
                        branchName: { $ifNull: ['$restaurant.name', 'Unknown Branch'] },
                        ordersCount: 1,
                        deliveredCount: 1,
                        stripeRevenue: { $round: ['$stripeRevenue', 2] },
                        codRevenue: { $round: ['$codRevenue', 2] },
                        revenue: { $round: ['$revenue', 2] },
                    },
                },
                { $sort: { revenue: -1, ordersCount: -1 } },
            ]),
            OrderModel.find({ createdAt: createdAtFilter })
                .select(
                    'userId customerDetails restaurantId totalAmount status paymentMethod paymentStatus createdAt',
                )
                .populate('userId', 'name email')
                .populate('restaurantId', 'name')
                .sort({ createdAt: -1 })
                .limit(MAX_REPORT_ORDER_ROWS)
                .lean(),
        ]);

        const orderStats = orderSummaryRows[0];
        const totalOrders = orderStats?.totalOrders ?? 0;
        const totalRevenue = Number((orderStats?.totalRevenue ?? 0).toFixed(2));
        const averageOrderValue = totalOrders > 0 ? Number((totalRevenue / totalOrders).toFixed(2)) : 0;

        const orders: IReportOrderRow[] = rawOrders.map((doc) => {
            const customer = doc.userId as unknown as { name?: string; email?: string } | null;
            const walkIn = (doc as unknown as { customerDetails?: { name?: string; email?: string } })
                .customerDetails;
            const branch = doc.restaurantId as unknown as { name?: string } | null;
            const createdAtDate = (doc as unknown as { createdAt?: Date }).createdAt;
            return {
                orderId: doc._id.toString(),
                createdAt: createdAtDate ? new Date(createdAtDate).toISOString() : '',
                customerName: walkIn?.name || customer?.name || 'Customer',
                customerEmail: walkIn?.email || customer?.email || '',
                branchName: branch?.name || 'Unknown Branch',
                paymentMethod: doc.paymentMethod === 'cod' ? 'cod' : 'stripe',
                paymentStatus: doc.paymentStatus || 'pending',
                status: doc.status,
                totalAmount: Number((doc.totalAmount ?? 0).toFixed(2)),
            };
        });

        return {
            summary: {
                totalOrders,
                totalRevenue,
                averageOrderValue,
                deliveredOrders: orderStats?.deliveredOrders ?? 0,
                cancelledOrFailedOrders: inactiveCount,
                stripeOrders: orderStats?.stripeOrders ?? 0,
                stripeRevenue: Number((orderStats?.stripeRevenue ?? 0).toFixed(2)),
                codOrders: orderStats?.codOrders ?? 0,
                codRevenue: Number((orderStats?.codRevenue ?? 0).toFixed(2)),
                newCustomers: customerCount,
                newBranches: branchCount,
            },
            orderBuckets,
            customerBuckets,
            branchBuckets,
            branchBreakdown,
            orders,
        };
    };
}
