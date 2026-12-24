import 'reflect-metadata';
import { Document } from '@langchain/core/documents';
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from '../../src/constants';
import { BadRequestError, NotFoundError } from '../../src/errors';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { RagPipelineHelper } from '../../src/helpers/rag-pipeline.helper';
import { ChatbotService } from '../../src/services/chatbot.service';
import { UserRole } from '../../src/types';

jest.mock('../../src/config/app-config', () => ({
    appConfig: {
        NODE_ENVIRONMENT: 'test',
        GEMINI_API_KEY: 'AIzaSyTestEnvGeminiKey',
        QDRANT_URL: 'http://localhost:6333',
        QDRANT_API_KEY: '',
        QDRANT_COLLECTION_NAME: 'restro_knowledge_base',
    },
}));

describe('LangChain + Qdrant RAG Pipeline & ChatbotService', () => {
    const createServiceMocks = () => {
        const knowledgeBaseRepository = {
            createDocument: jest.fn(),
            findDocumentById: jest.fn(),
            findDocumentBySourceKey: jest.fn(),
            updateDocumentById: jest.fn(),
            updateDocumentChunkCount: jest.fn().mockResolvedValue(undefined),
            deleteDocumentById: jest.fn(),
            findDocumentsPaginated: jest.fn(),
            findAllDocuments: jest.fn(),
            findSuggestedActiveTitles: jest.fn().mockResolvedValue([]),
            findActiveBranchesForSync: jest.fn().mockResolvedValue([]),
            findActiveMenusForSync: jest.fn().mockResolvedValue([]),
        };
        const ragPipeline = {
            indexDocument: jest.fn().mockResolvedValue(1),
            setDocumentActive: jest.fn().mockResolvedValue(undefined),
            deleteDocument: jest.fn().mockResolvedValue(undefined),
            askQuestion: jest.fn().mockResolvedValue({
                answer: 'You can pay using Stripe cards or Cash on Counter.',
                sources: [
                    {
                        documentId: 'doc-pay',
                        title: 'Payment Methods',
                        category: 'payments',
                        snippet: 'Stripe cards and COD accepted.',
                        score: 0.91,
                    },
                ],
                confidence: 0.91,
            }),
            getStatus: jest.fn().mockResolvedValue({
                url: 'http://localhost:6333',
                collectionName: 'restro_knowledge_base',
                connected: true,
                pointsCount: 4,
                vectorSize: 3072,
            }),
        };
        const featureSettingsService = {
            getPlatformFeatures: jest.fn().mockResolvedValue({ chatbotEnabled: true }),
        };
        const platformSettingsRepository = {
            getSettings: jest.fn().mockResolvedValue({ geminiModel: 'gemini-2.5-flash' }),
            upsertGeminiModel: jest.fn().mockImplementation(async (model: string) => ({
                geminiModel: model,
            })),
        };
        const service = new ChatbotService(
            knowledgeBaseRepository as never,
            ragPipeline as never,
            undefined,
            featureSettingsService as never,
            platformSettingsRepository as never,
        );
        return {
            service,
            knowledgeBaseRepository,
            ragPipeline,
            featureSettingsService,
            platformSettingsRepository,
        };
    };

    test('keeps KNOWLEDGE_BASE permissions strictly superAdmin-only by default', () => {
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.SUPER_ADMIN]).toContain(PERMISSIONS.KNOWLEDGE_BASE_READ);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.SUPER_ADMIN]).toContain(PERMISSIONS.KNOWLEDGE_BASE_MANAGE);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.ADMIN]).not.toContain(PERMISSIONS.KNOWLEDGE_BASE_READ);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.ADMIN]).not.toContain(PERMISSIONS.KNOWLEDGE_BASE_MANAGE);
    });

    test('blocks customer/public chatbot requests when chatbotEnabled is false while allowing SuperAdmin test', async () => {
        const { knowledgeBaseRepository, ragPipeline, platformSettingsRepository } = createServiceMocks();
        const featureSettingsService = {
            getPlatformFeatures: jest.fn().mockResolvedValue({ chatbotEnabled: false }),
        };
        const gatedService = new ChatbotService(
            knowledgeBaseRepository as never,
            ragPipeline as never,
            undefined,
            featureSettingsService as never,
            platformSettingsRepository as never,
        );

        await expect(gatedService.getSuggestedQuestions()).rejects.toThrow(BadRequestError);
        await expect(gatedService.askQuestion({ message: 'How can I pay?' })).rejects.toThrow(/disabled/i);

        const adminTestRes = await gatedService.askQuestion({
            message: 'How can I pay?',
            allowAdminBypass: true,
        });
        expect(adminTestRes.answer).toContain('Stripe');
    });

    test('RagPipelineHelper indexes chunks, toggles active, searches Qdrant, and invokes LLM', async () => {
        const client = {
            collectionExists: jest.fn().mockResolvedValue({ exists: true }),
            getCollection: jest.fn().mockResolvedValue({
                points_count: 2,
                config: { params: { vectors: { size: 3, distance: 'Cosine' } } },
            }),
            createCollection: jest.fn().mockResolvedValue(true),
            deleteCollection: jest.fn().mockResolvedValue(true),
            createPayloadIndex: jest.fn().mockResolvedValue({}),
            setPayload: jest.fn().mockResolvedValue({}),
        };
        const embeddings = {
            embedDocuments: jest.fn().mockResolvedValue([[0.1, 0.2, 0.3]]),
        };
        const vectorStore = {
            delete: jest.fn().mockResolvedValue(undefined),
            addVectors: jest.fn().mockResolvedValue(undefined),
            similaritySearchWithScore: jest.fn().mockResolvedValue([
                [
                    new Document({
                        pageContent: 'Customers can pay online via Stripe or Cash on Counter.',
                        metadata: {
                            documentId: 'doc-1',
                            documentTitle: 'Accepted Payments',
                            category: 'payments',
                            isActive: true,
                        },
                    }),
                    0.88,
                ],
            ]),
        };
        const invokeLlm = jest.fn().mockResolvedValue('Stripe and Cash on Counter are accepted.');

        const helper = RagPipelineHelper.createForTest({
            client: client as never,
            embeddings: embeddings as never,
            vectorStore: vectorStore as never,
            invokeLlm,
        });

        const count = await helper.indexDocument({
            documentId: 'doc-1',
            title: 'Accepted Payments',
            category: 'payments',
            content: 'Customers can pay online via Stripe or Cash on Counter.',
            tags: ['stripe', 'cod'],
            isActive: true,
        });
        expect(count).toBe(1);
        expect(vectorStore.delete).toHaveBeenCalledWith({
            filter: { must: [{ key: 'metadata.documentId', match: { value: 'doc-1' } }] },
        });
        expect(vectorStore.addVectors).toHaveBeenCalledTimes(1);

        await helper.setDocumentActive('doc-1', false);
        expect(client.setPayload).toHaveBeenCalledWith('restro_knowledge_base', {
            wait: true,
            key: 'metadata',
            payload: { isActive: false },
            filter: { must: [{ key: 'metadata.documentId', match: { value: 'doc-1' } }] },
        });

        const answer = await helper.askQuestion({
            query: 'How can I pay?',
            history: [{ role: 'user', content: 'Hi' }],
        });
        expect(vectorStore.similaritySearchWithScore).toHaveBeenCalledWith('How can I pay?', 4, {
            must: [{ key: 'metadata.isActive', match: { value: true } }],
        });
        expect(invokeLlm).toHaveBeenCalledTimes(1);
        expect(answer.answer).toBe('Stripe and Cash on Counter are accepted.');
        expect(answer.sources).toHaveLength(1);
        expect(answer.confidence).toBe(0.88);

        await helper.deleteDocument('doc-1');
        expect(vectorStore.delete).toHaveBeenCalledTimes(2);

        const status = await helper.getStatus();
        expect(status).toEqual({
            url: 'http://localhost:6333',
            collectionName: 'restro_knowledge_base',
            connected: true,
            pointsCount: 2,
            vectorSize: 3,
        });
    });

    test('RagPipelineHelper rejects empty embedding vectors instead of upserting empty vectors to Qdrant', async () => {
        const client = {
            collectionExists: jest.fn().mockResolvedValue({ exists: true }),
            getCollection: jest.fn().mockResolvedValue({
                points_count: 1,
                config: { params: { vectors: { size: 3072, distance: 'Cosine' } } },
            }),
            createPayloadIndex: jest.fn().mockResolvedValue({}),
        };
        const embeddings = {
            embedDocuments: jest.fn().mockResolvedValue([[]]),
            embedQuery: jest
                .fn()
                .mockRejectedValue(new Error('[429 Too Many Requests] Quota exceeded for embed_content')),
        };
        const vectorStore = {
            delete: jest.fn(),
            addVectors: jest.fn(),
        };

        const helper = RagPipelineHelper.createForTest({
            client: client as never,
            embeddings: embeddings as never,
            vectorStore: vectorStore as never,
        });

        await expect(
            helper.indexDocument({
                documentId: 'doc-rate-limit',
                title: 'Large PDF',
                category: 'general',
                content: 'Sample knowledge content exceeding rate limit.',
                isActive: true,
            }),
        ).rejects.toThrow(/rate limit/i);

        expect(vectorStore.addVectors).not.toHaveBeenCalled();
    });

    test('ChatbotService orchestrates askQuestion, CRUD, reindex, seedStarter, and syncCatalog', async () => {
        const { service, knowledgeBaseRepository, ragPipeline, platformSettingsRepository } =
            createServiceMocks();

        await expect(service.askQuestion({ message: '   ' })).rejects.toThrow(BadRequestError);

        knowledgeBaseRepository.findSuggestedActiveTitles.mockResolvedValueOnce(['Payment Methods']);
        const askRes = await service.askQuestion({ message: 'How can I pay?' });
        expect(askRes.mode).toBe('gemini-rag');
        expect(askRes.vectorStore).toBe('qdrant');
        expect(askRes.suggestedQuestions).toEqual(['Tell me about Payment Methods']);
        expect(ragPipeline.askQuestion).toHaveBeenCalledWith(
            expect.objectContaining({
                query: 'How can I pay?',
                modelName: 'gemini-2.5-flash',
            }),
        );

        const updatedModel = await service.updateGeminiModel('sa-1', 'gemini-3.5-flash-lite');
        expect(platformSettingsRepository.upsertGeminiModel).toHaveBeenCalledWith(
            'gemini-3.5-flash-lite',
            'sa-1',
        );
        expect(updatedModel.geminiModel).toBe('gemini-3.5-flash-lite');
        await expect(service.updateGeminiModel('sa-1', 'invalid-model')).rejects.toThrow(BadRequestError);

        knowledgeBaseRepository.createDocument.mockResolvedValueOnce({
            _id: { toString: () => 'doc-1' },
            title: 'Refund Policy',
            category: 'policies',
            content: 'Orders cancelled before preparation are refunded automatically.',
            tags: ['refund'],
            isActive: true,
        });
        knowledgeBaseRepository.findDocumentById.mockResolvedValueOnce({
            _id: 'doc-1',
            title: 'Refund Policy',
            chunkCount: 1,
        });

        const created = await service.createDocument('sa-1', {
            title: 'Refund Policy',
            category: 'policies',
            content: 'Orders cancelled before preparation are refunded automatically.',
            tags: ['Refund', 'refund'],
        });
        expect(created.chunkCount).toBe(1);
        expect(ragPipeline.indexDocument).toHaveBeenCalledTimes(1);
        expect(knowledgeBaseRepository.updateDocumentChunkCount).toHaveBeenCalledWith('doc-1', 1);

        knowledgeBaseRepository.findDocumentById.mockResolvedValueOnce({ _id: 'doc-1', isActive: true });
        knowledgeBaseRepository.updateDocumentById.mockResolvedValueOnce({ _id: 'doc-1', isActive: false });
        knowledgeBaseRepository.findDocumentById.mockResolvedValueOnce({ _id: 'doc-1', isActive: false });
        await service.updateDocument('sa-1', 'doc-1', { isActive: false });
        expect(ragPipeline.setDocumentActive).toHaveBeenCalledWith('doc-1', false);

        knowledgeBaseRepository.deleteDocumentById.mockResolvedValueOnce(null);
        await expect(service.deleteDocument('missing')).rejects.toThrow(NotFoundError);

        knowledgeBaseRepository.deleteDocumentById.mockResolvedValueOnce({ _id: 'doc-1' });
        await service.deleteDocument('doc-1');
        expect(ragPipeline.deleteDocument).toHaveBeenCalledWith('doc-1');

        knowledgeBaseRepository.findDocumentBySourceKey.mockResolvedValue(null);
        knowledgeBaseRepository.createDocument.mockImplementation(async (input) => ({
            _id: { toString: () => `seed-${input.sourceKey}` },
            ...input,
        }));
        const seeded = await service.seedStarterKnowledgeBase('sa-1');
        expect(seeded.createdCount).toBe(5);
        expect(seeded.skippedCount).toBe(0);

        knowledgeBaseRepository.findActiveBranchesForSync.mockResolvedValueOnce([
            { name: 'Restro Downtown', city: 'Kochi', country: 'India', deliveryTime: 30, cuisines: [] },
        ]);
        knowledgeBaseRepository.findActiveMenusForSync.mockResolvedValueOnce([
            {
                name: 'Masala Dosa',
                description: 'Crispy dosa',
                price: 140,
                category: 'South Indian',
                isVeg: true,
            },
        ]);
        const synced = await service.syncCatalogToKnowledgeBase('sa-1');
        expect(synced.syncedDocuments).toBe(2);
        expect(synced.totalChunks).toBe(2);
    });

    test('caches configured Gemini model in Redis and invalidates on updateGeminiModel', async () => {
        const getSpy = jest
            .spyOn(cacheHelper, 'getCachedJson')
            .mockResolvedValueOnce('gemini-3.5-flash-lite');
        const setSpy = jest.spyOn(cacheHelper, 'setCachedJson').mockResolvedValue(undefined);
        const delSpy = jest.spyOn(cacheHelper, 'deleteCacheKeys').mockResolvedValue(undefined);

        const { service, ragPipeline, platformSettingsRepository } = createServiceMocks();
        await service.askQuestion({ message: 'What is the menu?' });

        expect(platformSettingsRepository.getSettings).not.toHaveBeenCalled();
        expect(ragPipeline.askQuestion).toHaveBeenCalledWith(
            expect.objectContaining({ modelName: 'gemini-3.5-flash-lite' }),
        );

        await service.updateGeminiModel('sa-1', 'gemini-2.5-pro');
        expect(delSpy).toHaveBeenCalledWith('cache:chatbot:model');

        getSpy.mockRestore();
        setSpy.mockRestore();
        delSpy.mockRestore();
    });
});
