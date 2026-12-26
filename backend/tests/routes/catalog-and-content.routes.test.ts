import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error-handler.middleware';
import { PERMISSIONS } from '../../src/constants';
import { TokenType, UserRole } from '../../src/types';
import { createJwtAccessToken } from '../../src/utils';

const mockMenuService = {
    getMenu: jest.fn(),
    getMenuItem: jest.fn(),
};
const mockGlobalProductService = {
    getGlobalProductsPaginated: jest.fn(),
};
const mockCategoryService = {
    getCategoriesPaginated: jest.fn(),
    createCategory: jest.fn(),
};
const mockCatalogShowcaseService = {
    getPublicCatalogShowcase: jest.fn(),
};
const mockCuisineService = {
    getCuisines: jest.fn(),
    searchCuisines: jest.fn(),
};
const mockBlogService = {
    getPublishedBlogs: jest.fn(),
    getPublishedBlogBySlug: jest.fn(),
    getAdminBlogs: jest.fn(),
};
const mockRatingService = {
    addRating: jest.fn(),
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
        MenuService: jest.fn(() => mockMenuService),
        GlobalProductService: jest.fn(() => mockGlobalProductService),
        CategoryService: jest.fn(() => mockCategoryService),
        CatalogShowcaseService: jest.fn(() => mockCatalogShowcaseService),
        CuisineService: jest.fn(() => mockCuisineService),
        BlogService: jest.fn(() => mockBlogService),
        RatingService: jest.fn(() => mockRatingService),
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

import { menuRoutes } from '../../src/routes/menu.routes';
import { cuisineRoutes } from '../../src/routes/cuisine.routes';
import { blogRoutes } from '../../src/routes/blog.routes';
import { ratingRoutes } from '../../src/routes/rating.routes';

const createTestApp = () => {
    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use('/api/v1/menu', menuRoutes);
    app.use('/api/v1/cuisine', cuisineRoutes);
    app.use('/api/v1/blogs', blogRoutes);
    app.use('/api/v1/rating', ratingRoutes);
    app.use(errorHandler);
    return app;
};

describe('Menu, Cuisine, Blog & Rating Routes (Supertest)', () => {
    const app = createTestApp();
    const customerId = '507f1f77bcf86cd799439011';
    const restaurantId = '507f1f77bcf86cd799439012';

    beforeEach(() => {
        jest.clearAllMocks();
        mockSessionService.validateActiveSession.mockResolvedValue(true);
        mockRbacService.hasPermissions.mockResolvedValue(true);
    });

    test('GET /api/v1/menu/catalog/showcase and GET /api/v1/blogs return public catalog and blogs', async () => {
        mockCatalogShowcaseService.getPublicCatalogShowcase.mockResolvedValueOnce({
            products: [],
            totalCount: 0,
        });
        const showcaseRes = await request(app).get('/api/v1/menu/catalog/showcase');
        expect(showcaseRes.status).toBe(200);

        mockBlogService.getPublishedBlogs.mockResolvedValueOnce({ blogs: [], totalCount: 0 });
        const blogRes = await request(app).get('/api/v1/blogs');
        expect(blogRes.status).toBe(200);
    });

    test('GET /api/v1/blogs/admin blocks non-superAdmin users with 403', async () => {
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
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.BLOG_READ]);

        const res = await request(app)
            .get('/api/v1/blogs/admin')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${branchToken}`]);
        expect(res.status).toBe(403);
    });

    test('GET /api/v1/cuisine enforces permission and returns cuisines list', async () => {
        const token = createJwtAccessToken({
            userId: customerId,
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-u',
        });
        mockUserRepo.findUserById.mockResolvedValue({
            _id: customerId,
            name: 'Alice',
            email: 'a@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.CUISINE_READ]);
        mockCuisineService.getCuisines.mockResolvedValueOnce([{ _id: 'c1', name: 'Italian' }]);

        const res = await request(app)
            .get('/api/v1/cuisine')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`]);
        expect(res.status).toBe(200);
        expect(res.body.data).toHaveLength(1);
    });

    test('POST /api/v1/rating validates rating range and records rating for authenticated user', async () => {
        const token = createJwtAccessToken({
            userId: customerId,
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-u',
        });
        mockUserRepo.findUserById.mockResolvedValue({
            _id: customerId,
            name: 'Alice',
            email: 'a@test.com',
            isVerified: true,
            isBlocked: false,
        });
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([PERMISSIONS.RATING_CREATE]);

        const invalidRes = await request(app)
            .post('/api/v1/rating')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .send({ restaurantId, rating: 9 });
        expect(invalidRes.status).toBe(400);

        mockRatingService.addRating.mockResolvedValueOnce({ _id: 'rate-1', rating: 5 });
        const okRes = await request(app)
            .post('/api/v1/rating')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${token}`])
            .send({ restaurantId, rating: 5 });
        expect(okRes.status).toBe(201);
    });
});
