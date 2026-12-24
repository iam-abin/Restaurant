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
import { DASHBOARD_ADMIN_CACHE_TTL_SECONDS, DASHBOARD_BRANCH_CACHE_TTL_SECONDS } from '../constants';
import {
    buildAdminDashboardCacheKey,
    buildBranchDashboardCacheKey,
    getCachedJson,
    setCachedJson,
} from '../helpers/cache.helper';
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

    public getRestaurantDashboardData = async (
        userId: string,
        query: IAdminReportQuery = { period: 'today' },
    ): Promise<IRestaurantDashboard> => {
        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantForCompanyUser(userId);
        if (!restaurant) throw new NotFoundError('Restaurant not found');

        const restaurantId: string = restaurant._id.toString();
        const cacheKey = buildBranchDashboardCacheKey(restaurantId, query);
        const cached = await getCachedJson<IRestaurantDashboard>(cacheKey);
        if (cached) return cached;

        const range = resolveReportRange(query);
        const dateRange = { start: range.start, end: range.end };

        // Fetch all required data concurrently
        const [orderStatusesWithCounts, totalRevenue, menusCount, cuisinesCount, ordersCount]: [
            IOrderStatusWithCounts[],
            number,
            number,
            number,
            number,
        ] = await Promise.all([
            this.orderRepository.countOrderStatuses(restaurantId, dateRange),
            this.orderRepository.findRestaurantTotalOrdersPrice(restaurantId, dateRange),
            this.menuRepository.countRestaurantMenuItems(restaurantId),
            this.restaurantCuisineRepository.countRestaurantCuisines(restaurantId),
            this.orderRepository.countRestaurantOrders({ restaurantId, dateRange }),
        ]);

        // Transform statuses
        const transformedStatusesWithCounts: IOrderStatusWithCounts[] =
            this.mapOrderStatusesWithCounts(orderStatusesWithCounts);

        const result: IRestaurantDashboard = {
            orderStatusData: transformedStatusesWithCounts,
            totalRevenue,
            menusCount,
            cuisinesCount,
            ordersCount,
            period: range.period,
            rangeLabel: range.rangeLabel,
        };
        await setCachedJson(cacheKey, result, DASHBOARD_BRANCH_CACHE_TTL_SECONDS);
        return result;
    };

    public getAdminDashboardCardData = async (
        query: IAdminReportQuery = { period: 'today' },
    ): Promise<IAdminDashboardCard> => {
        const cacheKey = buildAdminDashboardCacheKey('cards', query);
        const cached = await getCachedJson<IAdminDashboardCard>(cacheKey);
        if (cached) return cached;

        const range = resolveReportRange(query);
        const dateRange = { start: range.start, end: range.end };
        const [restaurantsCount, usersCount, totalOrderedPrice]: [number, number, number] = await Promise.all(
            [
                this.restaurantRepository.countRestaurants(dateRange),
                this.userRepository.countCustomers
                    ? this.userRepository.countCustomers(dateRange)
                    : this.profileRepository.countProfiles(dateRange),
                this.orderRepository.findAllOrdersPrice(dateRange),
            ],
        );

        const result: IAdminDashboardCard = {
            restaurantsCount,
            usersCount,
            totalTurnover: totalOrderedPrice,
            period: range.period,
            rangeLabel: range.rangeLabel,
        };
        await setCachedJson(cacheKey, result, DASHBOARD_ADMIN_CACHE_TTL_SECONDS);
        return result;
    };

    public getAdminDashboardGraphData = async (
        input: number | IAdminReportQuery = { period: 'today' },
    ): Promise<IAdminDashboardGraph> => {
        const cacheKey = buildAdminDashboardCacheKey('graph', input);
        const cached = await getCachedJson<IAdminDashboardGraph>(cacheKey);
        if (cached) return cached;

        if (typeof input !== 'number' && this.reportRepository) {
            const range = resolveReportRange(input);
            const [aggregations, userYears, orderYears] = await Promise.all([
                this.reportRepository.getAdminReportAggregations(range),
                this.userRepository.findMinMaxYears(),
                this.orderRepository.findOrderMinMaxYears(),
            ]);

            const years = [
                userYears.minYear,
                userYears.maxYear,
                orderYears.minYear,
                orderYears.maxYear,
            ].filter((value): value is number => typeof value === 'number');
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

            const result: IAdminDashboardGraph = {
                period: range.period,
                rangeLabel: range.rangeLabel,
                groupBy: range.groupBy,
                timeline,
                restaurantsCountByMonth: [],
                profilesCountByMonth: [],
                customersCountByMonth: [],
                revenueByMonth: [],
                minMaxYears,
            };
            await setCachedJson(cacheKey, result, DASHBOARD_ADMIN_CACHE_TTL_SECONDS);
            return result;
        }

        const year = typeof input === 'number' ? input : (input.year ?? new Date().getFullYear());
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

        const result: IAdminDashboardGraph = {
            restaurantsCountByMonth,
            profilesCountByMonth,
            customersCountByMonth,
            revenueByMonth,
            minMaxYears,
        };
        await setCachedJson(cacheKey, result, DASHBOARD_ADMIN_CACHE_TTL_SECONDS);
        return result;
    };

    public getAdminReportData = async (query: IAdminReportQuery): Promise<IAdminReportResponse> => {
        if (!this.reportRepository) {
            throw new BadRequestError('Report repository is not configured');
        }
        const cacheKey = buildAdminDashboardCacheKey('report', query);
        const cached = await getCachedJson<IAdminReportResponse>(cacheKey);
        if (cached) return cached;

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

        const result: IAdminReportResponse = {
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
        await setCachedJson(cacheKey, result, DASHBOARD_ADMIN_CACHE_TTL_SECONDS);
        return result;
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
