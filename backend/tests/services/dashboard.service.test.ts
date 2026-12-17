import 'reflect-metadata';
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
});
