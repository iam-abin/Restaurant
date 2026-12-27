import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error-handler.middleware';
import { PERMISSIONS } from '../../src/constants';
import { TokenType, UserRole } from '../../src/types';
import { createJwtAccessToken } from '../../src/utils';

const mockRestaurantService = {
    getRestaurant: jest.fn(),
    getARestaurant: jest.fn(),
};
const mockBranchService = {
    getBranchesPaginated: jest.fn(),
    updateBranchStaff: jest.fn(),
};
const mockBranchTimingService = {
    getDefaultTiming: jest.fn(),
    getBranchTiming: jest.fn(),
    resetBranchTimingToDefault: jest.fn(),
};
const mockDashboardService = {
    getRestaurantDashboardData: jest.fn(),
    getAdminDashboardCardData: jest.fn(),
    getAdminDashboardGraphData: jest.fn(),
    getAdminReportData: jest.fn(),
};
const mockProfileService = {
    getProfile: jest.fn(),
    getCustomersForAdmin: jest.fn(),
};
const mockOrderService = {
    getMyOrders: jest.fn(),
};
const mockEventLogService = {
    getEventLogs: jest.fn(),
};
const mockRbacService = {
    hasPermissions: jest.fn().mockResolvedValue(true),
    getEffectivePermissionsForAccount: jest.fn(),
};
const mockSessionService = {
    validateActiveSession: jest.fn().mockResolvedValue(true),
};
const mockUserRepo = { findUserById: jest.fn() };
const mockCompanyUserRepo = { findById: jest.fn() };

jest.mock('../../src/config/redis', () => ({
    redisClient: { status: 'wait', on: jest.fn() },
    isRedisReady: () => false,
    connectRedis: jest.fn(),
    disconnectRedis: jest.fn(),
    createBullMqConnection: jest.fn(),
}));

jest.mock('../../src/services', () => {
    const actual = jest.requireActual('../../src/services');
    return {
        ...actual,
        RestaurantService: jest.fn(() => mockRestaurantService),
        BranchService: jest.fn(() => mockBranchService),
        BranchTimingService: jest.fn(() => mockBranchTimingService),
        DashboardService: jest.fn(() => mockDashboardService),
        ProfileService: jest.fn(() => mockProfileService),
        OrderService: jest.fn(() => mockOrderService),
        EventLogService: jest.fn(() => mockEventLogService),
        RbacService: jest.fn(() => mockRbacService),
        SessionService: jest.fn(() => mockSessionService),
    };
});

jest.mock('../../src/database/repositories', () => {
    const actual = jest.requireActual('../../src/database/repositories');
    return {
        ...actual,
        UserRepository: jest.fn(() => mockUserRepo),
        CompanyUserRepository: jest.fn(() => mockCompanyUserRepo),
    };
});

import { restaurantRoutes } from '../../src/routes/restaurant.routes';
import { dashboardRoutes } from '../../src/routes/dashboard.routes';
import { profileRoutes } from '../../src/routes/profile.routes';
import { eventLogRoutes } from '../../src/routes/event-log.routes';

const createTestApp = () => {
    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use('/api/v1/restaurant', restaurantRoutes);
    app.use('/api/v1/dashboard', dashboardRoutes);
    app.use('/api/v1/profile', profileRoutes);
    app.use('/api/v1/event-logs', eventLogRoutes);
    app.use(errorHandler);
    return app;
};

describe('Restaurant, Dashboard, Profile & EventLog Routes (Supertest)', () => {
    const app = createTestApp();
    const superAdminId = '507f1f77bcf86cd799439099';
    const branchId = '507f1f77bcf86cd799439012';
    const staffId = '507f1f77bcf86cd799439055';

    beforeEach(() => {
        jest.clearAllMocks();
        mockSessionService.validateActiveSession.mockResolvedValue(true);
        mockRbacService.hasPermissions.mockResolvedValue(true);
    });

    test('PATCH /api/v1/restaurant/branches/:restaurantId/staff/:userId supports password update and validates min length', async () => {
        const superToken = createJwtAccessToken({
            userId: superAdminId,
            role: UserRole.SUPER_ADMIN,
            userType: 'company',
            sessionId: 'sess-sa',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: superAdminId,
            name: 'SuperAdmin',
            email: 'sa@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([
            PERMISSIONS.BRANCH_ADMIN_UPDATE,
        ]);

        const shortPwRes = await request(app)
            .patch(`/api/v1/restaurant/branches/${branchId}/staff/${staffId}`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`])
            .send({ password: '12' });
        expect(shortPwRes.status).toBe(400);

        mockBranchService.updateBranchStaff.mockResolvedValueOnce({
            _id: staffId,
            name: 'Updated Manager',
        });
        const okRes = await request(app)
            .patch(`/api/v1/restaurant/branches/${branchId}/staff/${staffId}`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`])
            .send({ name: 'Updated Manager', password: 'strongPassword9' });
        expect(okRes.status).toBe(200);
        expect(mockBranchService.updateBranchStaff).toHaveBeenCalledWith(
            expect.objectContaining({
                branchId,
                userId: staffId,
                dto: expect.objectContaining({ password: 'strongPassword9' }),
            }),
        );
    });

    test('GET /api/v1/dashboard/admin/card and /api/v1/event-logs enforce auth and role guards', async () => {
        const adminToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439022',
            role: UserRole.ADMIN,
            userType: 'company',
            sessionId: 'sess-adm',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439022',
            name: 'Admin',
            email: 'adm@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([
            PERMISSIONS.DASHBOARD_ADMIN_READ,
            PERMISSIONS.EVENT_LOG_READ,
        ]);
        mockDashboardService.getAdminDashboardCardData.mockResolvedValueOnce({ totalRevenue: 5000 });

        const cardRes = await request(app)
            .get('/api/v1/dashboard/admin/card')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${adminToken}`]);
        expect(cardRes.status).toBe(200);

        const logsForbidden = await request(app)
            .get('/api/v1/event-logs')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${adminToken}`]);
        expect(logsForbidden.status).toBe(403);

        const reportForbidden = await request(app)
            .get('/api/v1/dashboard/admin/report?period=today')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${adminToken}`]);
        expect(reportForbidden.status).toBe(403);
    });

    test('GET /api/v1/dashboard/admin/report validates custom dates and serves superAdmin reports', async () => {
        const superToken = createJwtAccessToken({
            userId: superAdminId,
            role: UserRole.SUPER_ADMIN,
            userType: 'company',
            sessionId: 'sess-sa',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: superAdminId,
            name: 'SuperAdmin',
            email: 'sa@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([
            PERMISSIONS.DASHBOARD_ADMIN_READ,
        ]);

        const badCustomRes = await request(app)
            .get('/api/v1/dashboard/admin/report?period=custom&startDate=2026-12-20&endDate=2026-12-01')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`]);
        expect(badCustomRes.status).toBe(400);

        mockDashboardService.getAdminReportData.mockResolvedValueOnce({
            period: 'year',
            rangeLabel: 'Year 2026',
            summary: { totalOrders: 10, totalRevenue: 4500 },
        });
        const okRes = await request(app)
            .get('/api/v1/dashboard/admin/report?period=year&year=2026')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`]);
        expect(okRes.status).toBe(200);
        expect(okRes.body.data.rangeLabel).toBe('Year 2026');
    });

    test('GET /api/v1/profile returns profile for authorized customer', async () => {
        const custToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439011',
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-cust',
        });
        mockUserRepo.findUserById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439011',
            name: 'Alice',
            email: 'alice@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.PROFILE_READ]);
        mockProfileService.getProfile.mockResolvedValueOnce({
            _id: 'prof-1',
            userId: { name: 'Alice' },
        });

        const res = await request(app)
            .get('/api/v1/profile')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${custToken}`]);
        expect(res.status).toBe(200);
        expect(res.body.data._id).toBe('prof-1');
    });

    test('GET /api/v1/dashboard/restaurant and /admin/graph support today default, week, month, year, and custom date validation', async () => {
        const branchToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439021',
            role: UserRole.BRANCH_ADMIN,
            userType: 'company',
            sessionId: 'sess-ba',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439021',
            name: 'BA',
            email: 'ba@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([
            PERMISSIONS.DASHBOARD_BRANCH_READ,
            PERMISSIONS.DASHBOARD_ADMIN_READ,
        ]);

        mockDashboardService.getRestaurantDashboardData.mockResolvedValueOnce({
            period: 'today',
            totalRevenue: 450,
            ordersCount: 2,
            menusCount: 10,
            cuisinesCount: 3,
            orderStatusData: [],
        });

        const branchTodayRes = await request(app)
            .get('/api/v1/dashboard/restaurant')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`]);
        expect(branchTodayRes.status).toBe(200);
        expect(branchTodayRes.body.data.period).toBe('today');

        const badBranchCustom = await request(app)
            .get('/api/v1/dashboard/restaurant?period=custom&startDate=2026-12-20&endDate=2026-12-01')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`]);
        expect(badBranchCustom.status).toBe(400);

        mockDashboardService.getRestaurantDashboardData.mockResolvedValueOnce({
            period: 'custom',
            totalRevenue: 200,
            ordersCount: 1,
            menusCount: 10,
            cuisinesCount: 3,
            orderStatusData: [],
        });

        const equalBranchCustom = await request(app)
            .get('/api/v1/dashboard/restaurant?period=custom&startDate=2026-12-10&endDate=2026-12-10')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`]);
        expect(equalBranchCustom.status).toBe(200);

        mockDashboardService.getAdminDashboardGraphData.mockResolvedValueOnce({
            period: 'month',
            groupBy: 'day',
            timeline: [],
        });
        const adminGraphRes = await request(app)
            .get('/api/v1/dashboard/admin/graph?period=month')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`]);
        expect(adminGraphRes.status).toBe(200);
        expect(mockDashboardService.getAdminDashboardGraphData).toHaveBeenCalledWith(
            expect.objectContaining({ period: 'month' }),
        );
    });
});
