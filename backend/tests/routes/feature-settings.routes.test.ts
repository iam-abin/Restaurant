import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error.handler';
import { PERMISSIONS } from '../../src/constants';
import { DEFAULT_PLATFORM_FEATURES } from '../../src/helpers/feature-settings.helper';
import { TokenType, UserRole } from '../../src/types';
import { createJwtAccessToken } from '../../src/utils';

const mockFeatureSettingsService = {
    getPlatformFeatures: jest.fn(),
    updatePlatformFeatures: jest.fn(),
    getEffectiveBranchFeaturesForCustomer: jest.fn(),
    getBranchFeatureSettings: jest.fn(),
    updateBranchFeatureSettings: jest.fn(),
    resetBranchFeatureSettingsToDefault: jest.fn(),
};
const mockLandingShowcaseService = {
    getLandingShowcase: jest.fn(),
    updateLandingShowcase: jest.fn(),
};
const mockRbacService = {
    hasPermissions: jest.fn().mockResolvedValue(true),
    getEffectivePermissionsForAccount: jest.fn(),
};
const mockSessionService = {
    validateActiveSession: jest.fn().mockResolvedValue(true),
};
const mockCompanyUserRepo = {
    findById: jest.fn(),
};
const mockUserRepo = {
    findUserById: jest.fn(),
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
        FeatureSettingsService: jest.fn(() => mockFeatureSettingsService),
        LandingShowcaseService: jest.fn(() => mockLandingShowcaseService),
        RbacService: jest.fn(() => mockRbacService),
        SessionService: jest.fn(() => mockSessionService),
    };
});

jest.mock('../../src/database/repositories', () => {
    const actual = jest.requireActual('../../src/database/repositories');
    return {
        ...actual,
        CompanyUserRepository: jest.fn(() => mockCompanyUserRepo),
        UserRepository: jest.fn(() => mockUserRepo),
    };
});

import { featureSettingsRoutes } from '../../src/routes/feature-settings.routes';

const createTestApp = () => {
    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use('/api/v1/settings', featureSettingsRoutes);
    app.use(errorHandler);
    return app;
};

describe('Feature Settings Routes (Supertest)', () => {
    const app = createTestApp();
    const branchId = '507f1f77bcf86cd799439011';

    beforeEach(() => {
        jest.clearAllMocks();
        mockSessionService.validateActiveSession.mockResolvedValue(true);
        mockRbacService.hasPermissions.mockResolvedValue(true);
    });

    test('GET /api/v1/settings/public returns platform flags and validates branch ID param', async () => {
        mockFeatureSettingsService.getPlatformFeatures.mockResolvedValueOnce(DEFAULT_PLATFORM_FEATURES);

        const res = await request(app).get('/api/v1/settings/public');
        expect(res.status).toBe(200);
        expect(res.body.data.checkoutEnabled).toBe(true);

        const badBranchRes = await request(app).get('/api/v1/settings/public/branches/invalid-id');
        expect(badBranchRes.status).toBe(400);
    });

    test('PUT /api/v1/settings/platform requires superAdmin + RBAC_MANAGE', async () => {
        const noAuthRes = await request(app).put('/api/v1/settings/platform').send(DEFAULT_PLATFORM_FEATURES);
        expect(noAuthRes.status).toBe(401);

        const adminToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439022',
            role: UserRole.ADMIN,
            userType: 'company',
            sessionId: 'sess-adm',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439022',
            name: 'Admin',
            email: 'admin@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.RBAC_MANAGE]);

        const forbiddenRes = await request(app)
            .put('/api/v1/settings/platform')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${adminToken}`])
            .send(DEFAULT_PLATFORM_FEATURES);
        expect(forbiddenRes.status).toBe(403);

        const superToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439033',
            role: UserRole.SUPER_ADMIN,
            userType: 'company',
            sessionId: 'sess-sa',
        });
        mockFeatureSettingsService.updatePlatformFeatures.mockResolvedValueOnce({
            ...DEFAULT_PLATFORM_FEATURES,
            blogsEnabled: false,
        });

        const okRes = await request(app)
            .put('/api/v1/settings/platform')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`])
            .send({ ...DEFAULT_PLATFORM_FEATURES, blogsEnabled: false });
        expect(okRes.status).toBe(200);
        expect(okRes.body.data.blogsEnabled).toBe(false);
    });

    test('PUT and POST /api/v1/settings/branches/:restaurantId support branchAdmin updates and reset', async () => {
        const branchToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439044',
            role: UserRole.BRANCH_ADMIN,
            userType: 'company',
            sessionId: 'sess-ba',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439044',
            name: 'Branch Admin',
            email: 'ba@test.com',
            isVerified: true,
            isBlocked: false,
            branchId,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.BRANCH_UPDATE]);

        mockFeatureSettingsService.updateBranchFeatureSettings.mockResolvedValueOnce({
            restaurantId: branchId,
            usesDefaultFeatures: false,
            effectiveFeatures: {
                checkoutEnabled: true,
                cartEnabled: true,
                paymentMethods: { stripe: true, cod: false },
                ratingsEnabled: true,
            },
        });

        const putRes = await request(app)
            .put(`/api/v1/settings/branches/${branchId}`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`])
            .send({
                checkoutEnabled: true,
                cartEnabled: true,
                paymentMethods: { stripe: true, cod: false },
                ratingsEnabled: true,
            });
        expect(putRes.status).toBe(200);
        expect(putRes.body.data.usesDefaultFeatures).toBe(false);

        mockFeatureSettingsService.resetBranchFeatureSettingsToDefault.mockResolvedValueOnce({
            restaurantId: branchId,
            usesDefaultFeatures: true,
        });
        const resetRes = await request(app)
            .post(`/api/v1/settings/branches/${branchId}/reset`)
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`]);
        expect(resetRes.status).toBe(200);
        expect(resetRes.body.data.usesDefaultFeatures).toBe(true);
    });

    test('GET public and PUT platform landing showcase routes enforce permissions & validation', async () => {
        mockLandingShowcaseService.getLandingShowcase.mockResolvedValueOnce({
            bannerImages: ['https://cdn.example.com/b1.jpg'],
            spotlightProductIds: ['507f1f77bcf86cd799439099'],
            spotlightProducts: [],
        });

        const publicRes = await request(app).get('/api/v1/settings/public/landing-showcase');
        expect(publicRes.status).toBe(200);
        expect(publicRes.body.data.bannerImages).toHaveLength(1);

        const superToken = createJwtAccessToken({
            userId: '507f1f77bcf86cd799439055',
            role: UserRole.SUPER_ADMIN,
            userType: 'company',
            sessionId: 'sess-sa-landing',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: '507f1f77bcf86cd799439055',
            name: 'Super Admin',
            email: 'sa@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.RBAC_MANAGE]);

        const tooManySpotlight = await request(app)
            .put('/api/v1/settings/platform/landing-showcase')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`])
            .send({
                bannerSlots: [],
                spotlightProductIds: [
                    '507f1f77bcf86cd799439001',
                    '507f1f77bcf86cd799439002',
                    '507f1f77bcf86cd799439003',
                    '507f1f77bcf86cd799439004',
                ],
            });
        expect(tooManySpotlight.status).toBe(400);

        mockLandingShowcaseService.updateLandingShowcase.mockResolvedValueOnce({
            bannerImages: ['https://cdn.example.com/b1.jpg'],
            spotlightProductIds: ['507f1f77bcf86cd799439001'],
            spotlightProducts: [],
        });

        const okPut = await request(app)
            .put('/api/v1/settings/platform/landing-showcase')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${superToken}`])
            .send({
                bannerSlots: [{ kind: 'existing', url: 'https://cdn.example.com/b1.jpg' }],
                spotlightProductIds: ['507f1f77bcf86cd799439001'],
            });
        expect(okPut.status).toBe(200);
        expect(okPut.body.data.bannerImages).toEqual(['https://cdn.example.com/b1.jpg']);
    });
});
