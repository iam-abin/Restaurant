import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error-handler.middleware';
import { TokenType, UserRole } from '../../src/types';
import { createJwtAccessToken } from '../../src/utils';

const mockS3Helper = {
    createPresignedUpload: jest.fn(),
    extractKeyFromUrlOrKey: jest.fn(),
    deleteByUrlOrKey: jest.fn(),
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

jest.mock('../../src/helpers/s3.helper', () => {
    const actual = jest.requireActual('../../src/helpers/s3.helper');
    return {
        ...actual,
        S3Helper: jest.fn(() => mockS3Helper),
    };
});

jest.mock('../../src/services', () => {
    const actual = jest.requireActual('../../src/services');
    return {
        ...actual,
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

import { storageRoutes } from '../../src/routes/storage.routes';

const createTestApp = () => {
    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use('/api/v1/storage', storageRoutes);
    app.use(errorHandler);
    return app;
};

describe('Storage Routes (Presigned Upload & Delete)', () => {
    const app = createTestApp();
    const customerId = '507f1f77bcf86cd799439021';
    const superAdminId = '507f1f77bcf86cd799439022';

    beforeEach(() => {
        jest.clearAllMocks();
        mockSessionService.validateActiveSession.mockResolvedValue(true);
    });

    test('customers can generate profile presigned URLs, but cannot upload blogs or knowledge_base files', async () => {
        const customerToken = createJwtAccessToken({
            userId: customerId,
            role: UserRole.USER,
            userType: 'customer',
            sessionId: 'sess-cust',
        });
        mockUserRepo.findUserById.mockResolvedValue({
            _id: customerId,
            name: 'Customer',
            email: 'cust@restro.com',
            role: UserRole.USER,
            isVerified: true,
            isBlocked: false,
        });

        mockS3Helper.createPresignedUpload.mockResolvedValueOnce({
            uploadUrl: 'https://s3.example.com/put-avatar',
            fileUrl: 'https://s3.example.com/images/profiles/avatar.jpg',
            key: 'images/profiles/avatar.jpg',
            folder: 'images/profiles',
            expiresIn: 300,
        });

        const okRes = await request(app)
            .post('/api/v1/storage/presigned-upload')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${customerToken}`])
            .send({
                category: 'profiles',
                fileName: 'avatar.jpg',
                contentType: 'image/jpeg',
                fileSize: 102400,
            });
        expect(okRes.status).toBe(200);
        expect(okRes.body.data.folder).toBe('images/profiles');

        const missingSizeRes = await request(app)
            .post('/api/v1/storage/presigned-upload')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${customerToken}`])
            .send({
                category: 'profiles',
                fileName: 'avatar.jpg',
                contentType: 'image/jpeg',
            });
        expect(missingSizeRes.status).toBe(400);

        const oversizedRes = await request(app)
            .post('/api/v1/storage/presigned-upload')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${customerToken}`])
            .send({
                category: 'profiles',
                fileName: 'avatar.jpg',
                contentType: 'image/jpeg',
                fileSize: 15 * 1024 * 1024,
            });
        expect(oversizedRes.status).toBe(400);

        const forbiddenRes = await request(app)
            .post('/api/v1/storage/presigned-upload')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${customerToken}`])
            .send({
                category: 'knowledge_base',
                fileName: 'secret.pdf',
                contentType: 'application/pdf',
                fileSize: 2048,
            });
        expect(forbiddenRes.status).toBe(403);
    });

    test('SuperAdmin can presign knowledge_base documents and delete S3 objects', async () => {
        const saToken = createJwtAccessToken({
            userId: superAdminId,
            role: UserRole.SUPER_ADMIN,
            userType: 'company',
            sessionId: 'sess-sa',
        });
        mockCompanyUserRepo.findById.mockResolvedValue({
            _id: superAdminId,
            name: 'Super Admin',
            email: 'super@restro.com',
            role: UserRole.SUPER_ADMIN,
            isVerified: true,
            isBlocked: false,
        });

        mockS3Helper.createPresignedUpload.mockResolvedValueOnce({
            uploadUrl: 'https://s3.example.com/put-pdf',
            fileUrl: 'https://s3.example.com/documents/pdf/guide.pdf',
            key: 'documents/pdf/guide.pdf',
            folder: 'documents/pdf',
            expiresIn: 300,
        });

        const presignRes = await request(app)
            .post('/api/v1/storage/presigned-upload')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${saToken}`])
            .send({
                category: 'knowledge_base',
                fileName: 'guide.pdf',
                contentType: 'application/pdf',
                fileSize: 512000,
            });
        expect(presignRes.status).toBe(200);
        expect(presignRes.body.data.key).toBe('documents/pdf/guide.pdf');

        mockS3Helper.extractKeyFromUrlOrKey.mockReturnValueOnce('images/menus/old-dish.jpg');
        mockS3Helper.deleteByUrlOrKey.mockResolvedValueOnce(true);

        const delRes = await request(app)
            .delete('/api/v1/storage/object')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${saToken}`])
            .send({
                urlOrKey: 'https://s3.example.com/images/menus/old-dish.jpg',
            });
        expect(delRes.status).toBe(200);
        expect(delRes.body.data.deleted).toBe(true);
    });
});
