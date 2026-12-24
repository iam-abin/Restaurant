import 'reflect-metadata';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { DashboardService } from '../../src/services/dashboard.service';

describe('DashboardService (Admin Analytics)', () => {
    test('getAdminDashboardGraphData returns monthly customer registrations, revenue, and merged year bounds', async () => {
        const restaurantRepository = {
            findRestaurantsCountGroupedByMonth: jest.fn().mockResolvedValue([{ month: 2, count: 3 }]),
        };
        const restaurantCuisineRepository = {};
        const profileRepository = {
            findProfilesCountGroupedByMonth: jest.fn().mockResolvedValue([{ month: 2, count: 4 }]),
        };
        const orderRepository = {
            findMonthlyRevenueGroupedByMonth: jest
                .fn()
                .mockResolvedValue([{ month: 12, revenue: 1499.5, ordersCount: 5 }]),
            findOrderMinMaxYears: jest.fn().mockResolvedValue({ minYear: 2025, maxYear: 2026 }),
        };
        const menuRepository = {};
        const userRepository = {
            findCustomersCountGroupedByMonth: jest.fn().mockResolvedValue([{ month: 12, count: 9 }]),
            findMinMaxYears: jest.fn().mockResolvedValue({ minYear: 2024, maxYear: 2026 }),
        };

        const service = new DashboardService(
            restaurantRepository as never,
            restaurantCuisineRepository as never,
            profileRepository as never,
            orderRepository as never,
            menuRepository as never,
            userRepository as never,
        );

        const result = await service.getAdminDashboardGraphData(2026);

        expect(result.customersCountByMonth).toEqual([{ month: 12, count: 9 }]);
        expect(result.revenueByMonth).toEqual([{ month: 12, revenue: 1499.5, ordersCount: 5 }]);
        expect(result.restaurantsCountByMonth).toEqual([{ month: 2, count: 3 }]);
        expect(result.minMaxYears).toEqual({ minYear: 2024, maxYear: 2026 });
    });

    test('getRestaurantDashboardData and getAdminDashboardCardData filter by today by default and support week/custom ranges', async () => {
        const restaurantId = '507f1f77bcf86cd799439055';
        const restaurantRepository = {
            findRestaurantForCompanyUser: jest
                .fn()
                .mockResolvedValue({ _id: { toString: () => restaurantId } }),
            countRestaurants: jest.fn().mockResolvedValue(4),
        };
        const restaurantCuisineRepository = {
            countRestaurantCuisines: jest.fn().mockResolvedValue(6),
        };
        const profileRepository = {
            countProfiles: jest.fn().mockResolvedValue(12),
        };
        const orderRepository = {
            countOrderStatuses: jest.fn().mockResolvedValue([{ status: 'confirmed', count: 3 }]),
            findRestaurantTotalOrdersPrice: jest.fn().mockResolvedValue(1250),
            countRestaurantOrders: jest.fn().mockResolvedValue(3),
            findAllOrdersPrice: jest.fn().mockResolvedValue(9900),
            findOrderMinMaxYears: jest.fn().mockResolvedValue({ minYear: 2025, maxYear: 2026 }),
        };
        const menuRepository = {
            countRestaurantMenuItems: jest.fn().mockResolvedValue(18),
        };
        const userRepository = {
            countCustomers: jest.fn().mockResolvedValue(9),
            findMinMaxYears: jest.fn().mockResolvedValue({ minYear: 2024, maxYear: 2026 }),
        };
        const reportRepository = {
            getAdminReportAggregations: jest.fn().mockResolvedValue({
                orderBuckets: [{ bucket: '10', orders: 2, revenue: 700 }],
                customerBuckets: [{ bucket: '10', count: 1 }],
                branchBuckets: [{ bucket: '10', count: 1 }],
            }),
        };

        const service = new DashboardService(
            restaurantRepository as never,
            restaurantCuisineRepository as never,
            profileRepository as never,
            orderRepository as never,
            menuRepository as never,
            userRepository as never,
            reportRepository as never,
        );

        const branchToday = await service.getRestaurantDashboardData('actor-1');
        expect(branchToday.period).toBe('today');
        expect(branchToday.totalRevenue).toBe(1250);
        expect(branchToday.ordersCount).toBe(3);
        expect(orderRepository.countRestaurantOrders).toHaveBeenCalledWith(
            expect.objectContaining({
                restaurantId,
                dateRange: expect.objectContaining({
                    start: expect.any(Date),
                    end: expect.any(Date),
                }),
            }),
        );

        const adminWeekCards = await service.getAdminDashboardCardData({ period: 'week' });
        expect(adminWeekCards).toMatchObject({
            period: 'week',
            totalTurnover: 9900,
            usersCount: 9,
            restaurantsCount: 4,
        });

        const adminTodayGraph = await service.getAdminDashboardGraphData({ period: 'today' });
        expect(adminTodayGraph.period).toBe('today');
        expect(adminTodayGraph.groupBy).toBe('hour');
        expect(adminTodayGraph.timeline).toHaveLength(24);
    });

    test('uses Redis cache for branch/admin dashboards and report queries', async () => {
        const restaurantId = '507f1f77bcf86cd799439088';
        const cachedBranch = {
            orderStatusData: [],
            totalRevenue: 4500,
            menusCount: 10,
            cuisinesCount: 4,
            ordersCount: 9,
            period: 'today' as const,
            rangeLabel: 'Today',
        };
        const getOrSetSpy = jest.spyOn(cacheHelper, 'getOrSetCachedJson').mockResolvedValueOnce(cachedBranch);

        const restaurantRepository = {
            findRestaurantForCompanyUser: jest
                .fn()
                .mockResolvedValue({ _id: { toString: () => restaurantId } }),
            countRestaurants: jest.fn().mockResolvedValue(2),
        };
        const orderRepository = {
            countOrderStatuses: jest.fn(),
            findRestaurantTotalOrdersPrice: jest.fn(),
            countRestaurantOrders: jest.fn(),
            findAllOrdersPrice: jest.fn().mockResolvedValue(2000),
        };
        const userRepository = { countCustomers: jest.fn().mockResolvedValue(5) };

        const service = new DashboardService(
            restaurantRepository as never,
            { countRestaurantCuisines: jest.fn() } as never,
            { countProfiles: jest.fn() } as never,
            orderRepository as never,
            { countRestaurantMenuItems: jest.fn() } as never,
            userRepository as never,
        );

        const branchRes = await service.getRestaurantDashboardData('actor-1', { period: 'today' });
        expect(branchRes).toEqual(cachedBranch);
        expect(orderRepository.countOrderStatuses).not.toHaveBeenCalled();

        getOrSetSpy.mockImplementationOnce(
            async (_k: string, _ttl: number, fetcher: () => Promise<unknown>) => fetcher(),
        );
        const cardRes = await service.getAdminDashboardCardData({ period: 'month' });
        expect(cardRes).toMatchObject({ totalTurnover: 2000, period: 'month' });
        expect(getOrSetSpy).toHaveBeenCalledWith(
            expect.stringMatching(/^cache:dashboard:admin:cards:/),
            120,
            expect.any(Function),
        );

        getOrSetSpy.mockRestore();
    });
});
