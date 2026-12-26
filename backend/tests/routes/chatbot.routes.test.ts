import 'reflect-metadata';
import 'express-async-errors';
import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error-handler.middleware';
import { PERMISSIONS } from '../../src/constants';
import { TokenType, UserRole } from '../../src/types';
import { createJwtAccessToken } from '../../src/utils';

const mockChatbotService = {
    askQuestion: jest.fn(),
    getSuggestedQuestions: jest.fn(),
    listDocuments: jest.fn(),
    createDocument: jest.fn(),
    updateDocument: jest.fn(),
    deleteDocument: jest.fn(),
    reindexAllDocuments: jest.fn(),
    seedStarterKnowledgeBase: jest.fn(),
    syncCatalogToKnowledgeBase: jest.fn(),
    updateGeminiModel: jest.fn(),
};
const mockRbacService = {
    hasPermissions: jest.fn().mockResolvedValue(true),
    getEffectivePermissionsForAccount: jest.fn(),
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

const mockS3Helper = {
    getObjectBuffer: jest.fn(),
    buildPublicUrl: jest.fn((key: string) => `https://cdn.example.com/${key}`),
};

jest.mock('../../src/helpers/s3.helper', () => ({
    S3Helper: jest.fn(() => mockS3Helper),
}));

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
        ChatbotService: jest.fn(() => mockChatbotService),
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

import { chatbotRoutes } from '../../src/routes/chatbot.routes';

const createTestApp = () => {
    const app = express();
    app.use(cookieParser());
    app.use(express.json());
    app.use('/api/v1/chatbot', chatbotRoutes);
    app.use(errorHandler);
    return app;
};

describe('Chatbot & Knowledge Base Routes (Supertest)', () => {
    const app = createTestApp();
    const superAdminId = '507f1f77bcf86cd799439011';
    const adminId = '507f1f77bcf86cd799439012';
    const docId = '507f1f77bcf86cd799439013';

    beforeEach(() => {
        jest.clearAllMocks();
        mockSessionService.validateActiveSession.mockResolvedValue(true);
        mockRbacService.hasPermissions.mockResolvedValue(true);
    });

    test('GET /suggestions and POST /ask validate input and return grounded RAG response', async () => {
        mockChatbotService.getSuggestedQuestions.mockResolvedValueOnce([
            'What payment methods are accepted?',
        ]);
        const sugRes = await request(app).get('/api/v1/chatbot/suggestions');
        expect(sugRes.status).toBe(200);
        expect(sugRes.body.data.suggestions).toHaveLength(1);

        const badAsk = await request(app).post('/api/v1/chatbot/ask').send({ message: 'a' });
        expect(badAsk.status).toBe(400);

        mockChatbotService.askQuestion.mockResolvedValueOnce({
            answer: 'Stripe and Cash (COD) are accepted.',
            sources: [
                { documentId: docId, title: 'Payments', category: 'payments', snippet: '...', score: 0.9 },
            ],
            confidence: 0.9,
            mode: 'gemini-rag',
            vectorStore: 'qdrant',
            suggestedQuestions: [],
        });

        const okAsk = await request(app).post('/api/v1/chatbot/ask').send({ message: 'How can I pay?' });
        expect(okAsk.status).toBe(200);
        expect(okAsk.body.data.answer).toContain('Stripe');
    });

    test('SuperAdmin Knowledge Base endpoints reject non-superAdmin and allow SuperAdmin CRUD', async () => {
        const adminToken = createJwtAccessToken({
            userId: adminId,
            role: UserRole.ADMIN,
            userType: 'company',
            sessionId: 'sess-adm',
        });
        mockCompanyUserRepo.findById.mockResolvedValueOnce({
            _id: adminId,
            name: 'Admin',
            email: 'admin@restro.com',
            role: UserRole.ADMIN,
            isVerified: true,
            isBlocked: false,
        });

        const forbiddenRes = await request(app)
            .get('/api/v1/chatbot/admin/knowledge-base')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${adminToken}`]);
        expect(forbiddenRes.status).toBe(403);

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
        mockRbacService.getEffectivePermissionsForAccount.mockResolvedValue([
            PERMISSIONS.KNOWLEDGE_BASE_READ,
            PERMISSIONS.KNOWLEDGE_BASE_MANAGE,
        ]);

        mockChatbotService.createDocument.mockResolvedValueOnce({
            _id: docId,
            title: 'Delivery Info',
            category: 'orders',
            chunkCount: 1,
        });

        const createRes = await request(app)
            .post('/api/v1/chatbot/admin/knowledge-base')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${saToken}`])
            .send({
                title: 'Delivery Info',
                category: 'orders',
                content: 'Orders are prepared fresh and tracked live from My Orders.',
            });
        expect(createRes.status).toBe(201);
        expect(createRes.body.data._id).toBe(docId);

        mockChatbotService.seedStarterKnowledgeBase.mockResolvedValueOnce({
            createdCount: 5,
            skippedCount: 0,
        });
        const seedRes = await request(app)
            .post('/api/v1/chatbot/admin/knowledge-base/seed-starter')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${saToken}`]);
        expect(seedRes.status).toBe(200);
        expect(seedRes.body.data.createdCount).toBe(5);

        mockS3Helper.getObjectBuffer.mockResolvedValueOnce(Buffer.from('Dish,Price\nVeg Biryani,180'));
        const parseCsvRes = await request(app)
            .post('/api/v1/chatbot/admin/knowledge-base/parse-file')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${saToken}`])
            .send({
                fileKey: 'documents/csv/menu_prices.csv',
                fileName: 'menu_prices.csv',
            });
        expect(parseCsvRes.status).toBe(200);
        expect(parseCsvRes.body.data.fileType).toBe('csv');
        expect(parseCsvRes.body.data.fileKey).toBe('documents/csv/menu_prices.csv');
        expect(parseCsvRes.body.data.fileUrl).toBe('https://cdn.example.com/documents/csv/menu_prices.csv');
        expect(parseCsvRes.body.data.content).toContain('Dish: Veg Biryani | Price: 180');

        const missingKeyRes = await request(app)
            .post('/api/v1/chatbot/admin/knowledge-base/parse-file')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${saToken}`])
            .send({ fileName: 'script.exe' });
        expect(missingKeyRes.status).toBe(400);

        mockChatbotService.updateGeminiModel.mockResolvedValueOnce({
            geminiModel: 'gemini-3.5-flash-lite',
            availableModels: [{ value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite' }],
        });
        const updateModelRes = await request(app)
            .patch('/api/v1/chatbot/admin/model')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${saToken}`])
            .send({ model: 'gemini-3.5-flash-lite' });
        expect(updateModelRes.status).toBe(200);
        expect(updateModelRes.body.data.geminiModel).toBe('gemini-3.5-flash-lite');

        const invalidModelRes = await request(app)
            .patch('/api/v1/chatbot/admin/model')
            .set('Cookie', [`${TokenType.JwtAccessToken}=${saToken}`])
            .send({ model: 'unknown-model-xyz' });
        expect(invalidModelRes.status).toBe(400);
    });
});
