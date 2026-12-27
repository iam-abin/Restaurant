import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error-handler.middleware';
import { PERMISSIONS } from '../../src/constants';
import { TokenType, UserRole } from '../../src/types';
import { createJwtAccessToken } from '../../src/utils';

const mockSupportService = {
    submitContactUs: jest.fn(),
    raiseCustomerTicket: jest.fn(),
    getCustomerTickets: jest.fn(),
    getAdminSupportRequests: jest.fn(),
    updateAdminSupportRequest: jest.fn(),
};
const mockRbacService = {
    hasPermissions: jest.fn().mockResolvedValue(true),
    getEffectivePermissionsForAccount: jest.fn(),
    getPermissionsForUser: jest.fn(),
    getRolesWithPermissions: jest.fn(),
    getAllPermissions: jest.fn(),
    assignPermissionToRole: jest.fn(),
    removePermissionFromRole: jest.fn(),
    resetRolePermissionsToDefault: jest.fn(),
    getUsersForRbac: jest.fn(),
    getUserPermissionsDetail: jest.fn(),
    setUserPermission: jest.fn(),
    removeUserPermission: jest.fn(),
    createCompanyUser: jest.fn(),
    getCompanyUsersPaginated: jest.fn(),
    updateCompanyUserPassword: jest.fn(),
};
const mockSessionService = {
    validateActiveSession: jest.fn().mockResolvedValue(true),
};
const mockUserRepo = {
    findUserById: jest.fn(),
};
const mockCompanyUserRepo = {
    findById: jest.fn(),
};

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
        SupportService: jest.fn(() => mockSupportService),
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

import { supportRoutes } from '../../src/routes/support.routes';
import { rbacRoutes } from '../../src/routes/rbac.routes';

const createTestApp = () => {
    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use('/api/v1/support', supportRoutes);
    app.use('/api/v1/rbac', rbacRoutes);
    app.use(errorHandler);
    return app;
};

describe('Support & RBAC Routes (Supertest)', () => {
    const app = createTestApp();
    const customerId = '507f1f77bcf86cd799439011';
    const targetStaffId = '507f1f77bcf86cd799439055';

    beforeEach(() => {
        jest.clearAllMocks();
        mockSessionService.validateActiveSession.mockResolvedValue(true);
        mockRbacService.hasPermissions.mockResolvedValue(true);
    });

    test('POST /api/v1/support/contact enforces 3-tier IP+Email rate limit (3 requests / 15m)', async () => {
        mockSupportService.submitContactUs.mockResolvedValue({ _id: 'msg-1' });
        const body = {
            name: 'Visitor',
            email: 'visitor-spam@example.com',
            subject: 'Question',
            message: 'Hello there, testing contact endpoint limits.',
        };

        for (let i = 0; i < 3; i++) {
            const res = await request(app).post('/api/v1/support/contact').send(body);
            expect(res.status).toBe(201);
        }

        const blocked = await request(app).post('/api/v1/support/contact').send(body);
        expect(blocked.status).toBe(429);
    });

    test('POST /api/v1/support/contact blocks disposable emails using fakeout and allows normal emails', async () => {
        const blockedRes = await request(app).post('/api/v1/support/contact').send({
            name: 'Temp Visitor',
            email: 'tempcontact@mailinator.com',
            subject: 'Question',
            message: 'Testing disposable email check on contact us.',
        });
        expect(blockedRes.status).toBe(400);
        expect(mockSupportService.submitContactUs).not.toHaveBeenCalled();

        mockSupportService.submitContactUs.mockResolvedValueOnce({
            _id: 'msg-valid',
            ticketNumber: 'CNT-123456',
            email: 'realcontact@gmail.com',
        });
        const okRes = await request(app).post('/api/v1/support/contact').send({
            name: 'Real Visitor',
            email: 'realcontact@gmail.com',
            subject: 'Question',
            message: 'Testing normal email on contact us.',
        });
        expect(okRes.status).toBe(201);
        expect(mockSupportService.submitContactUs).toHaveBeenCalledTimes(1);
    });

    test('POST /api/v1/support/tickets enforces customer role and 3-per-10-min limit', async () => {
        const branchToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439022',
            role: UserRole.BRANCH_ADMIN,
            userType: 'company',
            sessionId: 'sess-ba',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439022',
            name: 'BA',
            email: 'ba@test.com',
            isVerified: true,
            isBlocked: false,
        });
        const nonCustomerRes = await request(app)
            .post('/api/v1/support/tickets')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`])
            .send({
                category: 'order_issue',
                subject: 'Test Issue',
                message: 'Testing non-customer rejection cleanly.',
            });
        expect(nonCustomerRes.status).toBe(403);

        const userToken = createJwtAccessToken({
            userId: customerId,
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-cust',
        });
        mockUserRepo.findUserById.mockResolvedValue({
            _id: customerId,
            name: 'Alice',
            email: 'alice@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockSupportService.raiseCustomerTicket.mockResolvedValue({ _id: 'tick-1' });

        const ticketPayload = {
            category: 'order_issue',
            subject: 'Missing item',
            message: 'My order was missing an item from the menu.',
        };
        for (let i = 0; i < 3; i++) {
            const res = await request(app)
                .post('/api/v1/support/tickets')
                .set('Cookie', [`${TokenType.JwtAccessToken}=${userToken}`])
                .send(ticketPayload);
            expect(res.status).toBe(201);
        }
        const fourth = await request(app)
            .post('/api/v1/support/tickets')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${userToken}`])
            .send(ticketPayload);
        expect(fourth.status).toBe(429);
    });

    test('PATCH /api/v1/rbac/company-users/:userId/password validates input and updates via RBAC_MANAGE', async () => {
        const superToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439099',
            role: UserRole.SUPER_ADMIN,
            userType: 'company',
            sessionId: 'sess-sa',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439099',
            name: 'SuperAdmin',
            email: 'sa@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.RBAC_MANAGE]);

        const shortPwRes = await request(app)
            .patch(`/api/v1/rbac/company-users/${targetStaffId}/password`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`])
            .send({ password: '12' });
        expect(shortPwRes.status).toBe(400);

        mockRbacService.updateCompanyUserPassword.mockResolvedValueOnce({
            _id: targetStaffId,
            name: 'Branch Staff',
        });
        const okRes = await request(app)
            .patch(`/api/v1/rbac/company-users/${targetStaffId}/password`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`])
            .send({ password: 'newStrongPassword' });
        expect(okRes.status).toBe(200);
        expect(mockRbacService.updateCompanyUserPassword).toHaveBeenCalledWith(
            targetStaffId,
            'newStrongPassword',
            expect.objectContaining({ role: UserRole.SUPER_ADMIN }),
        );
    });

    test('POST /api/v1/rbac/role-permissions/reset resets role defaults cleanly', async () => {
        const superToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439099',
            role: UserRole.SUPER_ADMIN,
            userType: 'company',
            sessionId: 'sess-sa',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439099',
            name: 'SuperAdmin',
            email: 'sa@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.RBAC_MANAGE]);
        mockRbacService.resetRolePermissionsToDefault.mockResolvedValueOnce(['order:read_branch']);

        const res = await request(app)
            .post('/api/v1/rbac/role-permissions/reset')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`])
            .send({ roleName: UserRole.BRANCH_EXECUTIVE });

        expect(res.status).toBe(200);
        expect(res.body.data).toEqual(['order:read_branch']);
    });
});
