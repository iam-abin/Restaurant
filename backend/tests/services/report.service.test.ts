import 'reflect-metadata';
import { buildReportTimeline, resolveReportRange } from '../../src/helpers/report-range.helper';
import { DashboardService } from '../../src/services/dashboard.service';
import { BadRequestError } from '../../src/errors';

describe('Admin Report Range Helper & DashboardService.getAdminReportData', () => {
    test('resolveReportRange calculates today, week, month, year, and custom bounds cleanly', () => {
        const refNow = new Date('2026-12-17T12:00:00.000Z'); // Thursday

        const today = resolveReportRange({ period: 'today', tzOffsetMinutes: 0 }, refNow);
        expect(today.groupBy).toBe('hour');
        expect(today.start.toISOString()).toBe('2026-12-17T00:00:00.000Z');
        expect(today.end.toISOString()).toBe('2026-12-17T23:59:59.999Z');

        const week = resolveReportRange({ period: 'week', tzOffsetMinutes: 0 }, refNow);
        expect(week.groupBy).toBe('day');
        expect(week.start.toISOString()).toBe('2026-12-14T00:00:00.000Z'); // Monday
        expect(week.end.toISOString()).toBe('2026-12-20T23:59:59.999Z'); // Sunday

        const month = resolveReportRange({ period: 'month', tzOffsetMinutes: 0 }, refNow);
        expect(month.groupBy).toBe('day');
        expect(month.start.toISOString()).toBe('2026-12-01T00:00:00.000Z');
        expect(month.end.toISOString()).toBe('2026-12-31T23:59:59.999Z');

        const year = resolveReportRange({ period: 'year', year: 2025, tzOffsetMinutes: 0 }, refNow);
        expect(year.groupBy).toBe('month');
        expect(year.start.toISOString()).toBe('2025-01-01T00:00:00.000Z');
        expect(year.end.toISOString()).toBe('2025-12-31T23:59:59.999Z');

        const custom = resolveReportRange(
            { period: 'custom', startDate: '2026-12-01', endDate: '2026-12-10', tzOffsetMinutes: 0 },
            refNow,
        );
        expect(custom.groupBy).toBe('day');
        expect(custom.start.toISOString()).toBe('2026-12-01T00:00:00.000Z');
        expect(custom.end.toISOString()).toBe('2026-12-10T23:59:59.999Z');
    });

    test('resolveReportRange allows equal custom dates and rejects missing or inverted custom dates', () => {
        const refNow = new Date('2026-12-17T12:00:00.000Z');
        const singleDay = resolveReportRange(
            {
                period: 'custom',
                startDate: '2026-12-10',
                endDate: '2026-12-10',
                tzOffsetMinutes: 0,
            },
            refNow,
        );
        expect(singleDay.groupBy).toBe('hour');
        expect(singleDay.start.toISOString()).toBe('2026-12-10T00:00:00.000Z');
        expect(singleDay.end.toISOString()).toBe('2026-12-10T23:59:59.999Z');

        expect(() => resolveReportRange({ period: 'custom' })).toThrow(BadRequestError);
        expect(() =>
            resolveReportRange({
                period: 'custom',
                startDate: '2026-12-20',
                endDate: '2026-12-10',
            }),
        ).toThrow(BadRequestError);
    });

    test('buildReportTimeline zero-fills 12 months for annual reports', () => {
        const range = resolveReportRange({ period: 'year', year: 2026, tzOffsetMinutes: 0 });
        const timeline = buildReportTimeline({
            range,
            orderBuckets: [{ bucket: '2026-12', orders: 4, revenue: 1200 }],
            customerBuckets: [{ bucket: '2026-12', count: 3 }],
            branchBuckets: [{ bucket: '2026-01', count: 1 }],
        });

        expect(timeline).toHaveLength(12);
        expect(timeline[0]).toMatchObject({ key: '2026-01', newBranches: 1, orders: 0 });
        expect(timeline[11]).toMatchObject({
            key: '2026-12',
            orders: 4,
            revenue: 1200,
            newCustomers: 3,
        });
    });

    test('DashboardService.getAdminReportData merges aggregations, timeline, and minMaxYears', async () => {
        const reportRepository = {
            getAdminReportAggregations: jest.fn().mockResolvedValue({
                summary: {
                    totalOrders: 5,
                    totalRevenue: 2500,
                    averageOrderValue: 500,
                    deliveredOrders: 4,
                    cancelledOrFailedOrders: 1,
                    stripeOrders: 3,
                    stripeRevenue: 1500,
                    codOrders: 2,
                    codRevenue: 1000,
                    newCustomers: 6,
                    newBranches: 1,
                },
                orderBuckets: [],
                customerBuckets: [],
                branchBuckets: [],
                branchBreakdown: [],
                orders: [],
            }),
        };
        const userRepository = {
            findMinMaxYears: jest.fn().mockResolvedValue({ minYear: 2024, maxYear: 2026 }),
        };
        const orderRepository = {
            findOrderMinMaxYears: jest.fn().mockResolvedValue({ minYear: 2025, maxYear: 2026 }),
        };

        const service = new DashboardService(
            {} as never,
            {} as never,
            {} as never,
            orderRepository as never,
            {} as never,
            userRepository as never,
            reportRepository as never,
        );

        const result = await service.getAdminReportData({ period: 'year', year: 2026 });
        expect(result.period).toBe('year');
        expect(result.summary.totalRevenue).toBe(2500);
        expect(result.timeline).toHaveLength(12);
        expect(result.minMaxYears).toEqual({ minYear: 2024, maxYear: 2026 });
    });
});
