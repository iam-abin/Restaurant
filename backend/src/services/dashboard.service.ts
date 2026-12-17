import { autoInjectable } from 'tsyringe';
import {
    MenuRepository,
    OrderRepository,
    ProfileRepository,
    ReportRepository,
    RestaurantCuisineRepository,
    RestaurantRepository,
    UserRepository,
} from '../database/repositories';
import { IRestaurantDocument } from '../database/models';
import { BadRequestError, NotFoundError } from '../errors';
import { buildReportTimeline, resolveReportRange } from '../helpers/report-range.helper';
import {
    IAdminDashboardCard,
    IAdminDashboardGraph,
    IAdminReportQuery,
    IAdminReportResponse,
    IOrderStatusWithCounts,
    CountByMonth,
    IRestaurantDashboard,
    MinMaxYears,
    OrderStatus,
    RevenueByMonth,
} from '../types';
// import { getCurrentYear } from '../utils';

@autoInjectable()
export class DashboardService {
    constructor(
        private readonly restaurantRepository: RestaurantRepository,
        private readonly restaurantCuisineRepository: RestaurantCuisineRepository,
        private readonly profileRepository: ProfileRepository,
        private readonly orderRepository: OrderRepository,
        private readonly menuRepository: MenuRepository,
        private readonly userRepository: UserRepository,
        private readonly reportRepository?: ReportRepository,
    ) {}

    public getRestaurantDashboardData = async (userId: string): Promise<IRestaurantDashboard> => {
        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantForCompanyUser(userId);
        if (!restaurant) throw new NotFoundError('Restaurant not found');

        const restaurantId: string = restaurant._id.toString();

        // Fetch all required data concurrently
        const [orderStatusesWithCounts, totalRevenue, menusCount, cuisinesCount, ordersCount]: [
            IOrderStatusWithCounts[],
            number,
            number,
            number,
            number,
        ] = await Promise.all([
            this.orderRepository.countOrderStatuses(restaurantId),
            this.orderRepository.findRestaurantTotalOrdersPrice(restaurantId),
            this.menuRepository.countRestaurantMenuItems(restaurantId),
            this.restaurantCuisineRepository.countRestaurantCuisines(restaurantId),
            this.orderRepository.countRestaurantOrders({ restaurantId }),
        ]);

        // Transform statuses
        const transformedStatusesWithCounts: IOrderStatusWithCounts[] =
            this.mapOrderStatusesWithCounts(orderStatusesWithCounts);

        return {
            orderStatusData: transformedStatusesWithCounts,
            totalRevenue,
            menusCount,
            cuisinesCount,
            ordersCount,
        };
    };

    public getAdminDashboardCardData = async (): Promise<IAdminDashboardCard> => {
        const [restaurantsCount, usersCount, totalOrderedPrice]: [number, number, number] = await Promise.all(
            [
                this.restaurantRepository.countRestaurants(),
                this.profileRepository.countProfiles(),
                this.orderRepository.findAllOrdersPrice(),
            ],
        );

        return {
            restaurantsCount,
            usersCount,
            totalTurnover: totalOrderedPrice,
        };
    };

    public getAdminDashboardGraphData = async (year: number): Promise<IAdminDashboardGraph> => {
        const [
            restaurantsCountByMonth,
            profilesCountByMonth,
            customersCountByMonth,
            revenueByMonth,
            userYears,
            orderYears,
        ]: [CountByMonth[], CountByMonth[], CountByMonth[], RevenueByMonth[], MinMaxYears, MinMaxYears] =
            await Promise.all([
                this.restaurantRepository.findRestaurantsCountGroupedByMonth(year),
                this.profileRepository.findProfilesCountGroupedByMonth(year),
                this.userRepository.findCustomersCountGroupedByMonth(year),
                this.orderRepository.findMonthlyRevenueGroupedByMonth(year),
                this.userRepository.findMinMaxYears(),
                this.orderRepository.findOrderMinMaxYears(),
            ]);

        const years = [userYears.minYear, userYears.maxYear, orderYears.minYear, orderYears.maxYear].filter(
            (value): value is number => typeof value === 'number',
        );
        const minMaxYears: MinMaxYears = {
            minYear: years.length > 0 ? Math.min(...years) : null,
            maxYear: years.length > 0 ? Math.max(...years) : null,
        };

        return {
            restaurantsCountByMonth,
            profilesCountByMonth,
            customersCountByMonth,
            revenueByMonth,
            minMaxYears,
        };
    };

    public getAdminReportData = async (query: IAdminReportQuery): Promise<IAdminReportResponse> => {
        if (!this.reportRepository) {
            throw new BadRequestError('Report repository is not configured');
        }
        const range = resolveReportRange(query);

        const [aggregations, userYears, orderYears] = await Promise.all([
            this.reportRepository.getAdminReportAggregations(range),
            this.userRepository.findMinMaxYears(),
            this.orderRepository.findOrderMinMaxYears(),
        ]);

        const years = [userYears.minYear, userYears.maxYear, orderYears.minYear, orderYears.maxYear].filter(
            (value): value is number => typeof value === 'number',
        );
        const minMaxYears: MinMaxYears = {
            minYear: years.length > 0 ? Math.min(...years) : null,
            maxYear: years.length > 0 ? Math.max(...years) : null,
        };

        const timeline = buildReportTimeline({
            range,
            orderBuckets: aggregations.orderBuckets,
            customerBuckets: aggregations.customerBuckets,
            branchBuckets: aggregations.branchBuckets,
        });

        return {
            period: range.period,
            rangeLabel: range.rangeLabel,
            startDate: range.start.toISOString(),
            endDate: range.end.toISOString(),
            groupBy: range.groupBy,
            summary: aggregations.summary,
            timeline,
            branchBreakdown: aggregations.branchBreakdown,
            orders: aggregations.orders,
            minMaxYears,
        };
    };

    private mapOrderStatusesWithCounts = (
        orderStatusesWithCounts: IOrderStatusWithCounts[],
    ): IOrderStatusWithCounts[] => {
        const allStatuses: OrderStatus[] = [
            OrderStatus.PENDING,
            OrderStatus.CONFIRMED,
            OrderStatus.PREPARING,
            OrderStatus.DELIVERED,
        ];

        const countsMap: Map<string, number> = new Map(
            orderStatusesWithCounts.map(({ status, count }) => [status, count || 0]),
        );

        const mappedStatuses: IOrderStatusWithCounts[] = allStatuses.map((status) => ({
            status,
            count: countsMap.get(status) || 0,
        }));

        return mappedStatuses;
    };
}
