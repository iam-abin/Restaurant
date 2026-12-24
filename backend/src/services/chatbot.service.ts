import { autoInjectable } from 'tsyringe';
import { appConfig } from '../config/app-config';
import {
    ALLOWED_GEMINI_MODELS,
    CACHE_CHATBOT_MODEL_KEY,
    CHATBOT_DEFAULT_SUGGESTIONS,
    GEMINI_MODEL_OPTIONS,
    RAG_DEFAULT_GEMINI_MODEL,
    SETTINGS_CACHE_TTL_SECONDS,
    STARTER_KNOWLEDGE_DOCUMENTS,
} from '../constants';
import { deleteCacheKeys, getCachedJson, setCachedJson } from '../helpers/cache.helper';
import { KnowledgeBaseRepository, PlatformSettingsRepository } from '../database/repositories';
import { BadRequestError, NotFoundError } from '../errors';
import {
    buildCatalogBranchSyncDocument,
    buildCatalogMenuSyncDocument,
} from '../helpers/knowledge-seed.helper';
import { RagPipelineHelper } from '../helpers/rag-pipeline.helper';
import { S3Helper } from '../helpers/s3.helper';
import { FeatureSettingsService } from './feature-settings.service';
import {
    IChatbotAskResponse,
    IChatHistoryMessage,
    IKnowledgeBaseListQuery,
    KnowledgeCategory,
    KnowledgeSourceType,
} from '../types';
import { getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';

@autoInjectable()
export class ChatbotService {
    constructor(
        private readonly knowledgeBaseRepository: KnowledgeBaseRepository,
        private readonly ragPipeline: RagPipelineHelper = new RagPipelineHelper(),
        private readonly s3Helper: S3Helper = new S3Helper(),
        private readonly featureSettingsService?: FeatureSettingsService,
        private readonly platformSettingsRepository?: PlatformSettingsRepository,
    ) {}

    private getConfiguredGeminiModel = async (): Promise<string> => {
        const cached = await getCachedJson<string>(CACHE_CHATBOT_MODEL_KEY);
        if (cached) return cached;

        const settings = await this.platformSettingsRepository?.getSettings();
        const model = settings?.geminiModel?.trim() || RAG_DEFAULT_GEMINI_MODEL;
        await setCachedJson(CACHE_CHATBOT_MODEL_KEY, model, SETTINGS_CACHE_TTL_SECONDS);
        return model;
    };

    private assertChatbotEnabled = async (allowAdminBypass: boolean = false): Promise<void> => {
        if (allowAdminBypass || !this.featureSettingsService) return;
        const features = await this.featureSettingsService.getPlatformFeatures();
        if (!features.chatbotEnabled) {
            throw new BadRequestError('AI Assistant chatbot is currently disabled');
        }
    };

    // Step helper: Chunk + embed the document into Qdrant, then store chunk count in MongoDB.
    private indexDocument = async (doc: {
        _id: { toString(): string } | string;
        title: string;
        category: KnowledgeCategory;
        content: string;
        tags?: string[];
        isActive: boolean;
    }): Promise<number> => {
        const documentId = typeof doc._id === 'string' ? doc._id : doc._id.toString();
        const chunkCount = await this.ragPipeline.indexDocument({
            documentId,
            title: doc.title,
            category: doc.category,
            content: doc.content,
            tags: doc.tags,
            isActive: doc.isActive,
        });
        await this.knowledgeBaseRepository.updateDocumentChunkCount(documentId, chunkCount);
        return chunkCount;
    };

    // Customer Q&A: Run RAG search + Gemini answer generation and return starter suggestions.
    public askQuestion = async (params: {
        message: string;
        history?: IChatHistoryMessage[];
        allowAdminBypass?: boolean;
    }): Promise<IChatbotAskResponse> => {
        await this.assertChatbotEnabled(params.allowAdminBypass);
        const query = params.message.trim();
        if (!query) {
            throw new BadRequestError('Question cannot be empty');
        }

        const [modelName, suggestedQuestions] = await Promise.all([
            this.getConfiguredGeminiModel(),
            this.getSuggestedQuestions(params.allowAdminBypass),
        ]);
        const ragResult = await this.ragPipeline.askQuestion({
            query,
            history: params.history,
            modelName,
        });

        return {
            answer: ragResult.answer,
            sources: ragResult.sources,
            confidence: ragResult.confidence,
            mode: 'gemini-rag',
            vectorStore: 'qdrant',
            suggestedQuestions,
        };
    };

    public getSuggestedQuestions = async (allowAdminBypass: boolean = false): Promise<string[]> => {
        await this.assertChatbotEnabled(allowAdminBypass);
        const titles = await this.knowledgeBaseRepository.findSuggestedActiveTitles(5);
        if (titles.length === 0) return CHATBOT_DEFAULT_SUGGESTIONS;
        return titles.map((title) => `Tell me about ${title}`);
    };

    // SuperAdmin List: Fetch paginated documents from MongoDB alongside live Qdrant status.
    public listDocuments = async (query: IKnowledgeBaseListQuery) => {
        const skip = getPaginationSkipValue(query.page, query.limit);
        const [{ documents, totalCount, stats }, qdrant, geminiModel] = await Promise.all([
            this.knowledgeBaseRepository.findDocumentsPaginated({
                search: query.search,
                category: query.category,
                isActive: query.isActive,
                skip,
                limit: query.limit,
            }),
            this.ragPipeline.getStatus(),
            this.getConfiguredGeminiModel(),
        ]);

        return {
            documents,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, query.limit),
            totalCount,
            page: query.page,
            limit: query.limit,
            stats: {
                ...stats,
                llmEnabled: Boolean(appConfig.GEMINI_API_KEY?.trim()),
                geminiModel,
                availableModels: GEMINI_MODEL_OPTIONS,
                qdrant,
            },
        };
    };

    public updateGeminiModel = async (
        actorId: string,
        model: string,
    ): Promise<{ geminiModel: string; availableModels: typeof GEMINI_MODEL_OPTIONS }> => {
        const normalizedModel = model.trim();
        if (!(ALLOWED_GEMINI_MODELS as readonly string[]).includes(normalizedModel)) {
            throw new BadRequestError('Unsupported Gemini model selected');
        }
        if (!this.platformSettingsRepository) {
            return { geminiModel: normalizedModel, availableModels: GEMINI_MODEL_OPTIONS };
        }
        const updated = await this.platformSettingsRepository.upsertGeminiModel(normalizedModel, actorId);
        await deleteCacheKeys(CACHE_CHATBOT_MODEL_KEY);
        return {
            geminiModel: updated.geminiModel || normalizedModel,
            availableModels: GEMINI_MODEL_OPTIONS,
        };
    };

    // SuperAdmin Create: Save document metadata in MongoDB, then vectorize & store in Qdrant.
    public createDocument = async (
        actorId: string,
        payload: {
            title: string;
            category: KnowledgeCategory;
            sourceType?: KnowledgeSourceType;
            content: string;
            tags?: string[];
            fileUrl?: string;
            fileKey?: string;
            isActive?: boolean;
        },
    ) => {
        const normalizedTags = (payload.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);
        const created = await this.knowledgeBaseRepository.createDocument({
            title: payload.title.trim(),
            category: payload.category,
            sourceType: payload.sourceType ?? 'manual',
            content: payload.content.trim(),
            tags: Array.from(new Set(normalizedTags)),
            ...(payload.fileUrl?.trim() ? { fileUrl: payload.fileUrl.trim() } : {}),
            ...(payload.fileKey?.trim() ? { fileKey: payload.fileKey.trim() } : {}),
            isActive: payload.isActive ?? true,
            createdBy: actorId,
            updatedBy: actorId,
        });

        const chunkCount = await this.indexDocument(created);
        return (
            (await this.knowledgeBaseRepository.findDocumentById(created._id.toString())) ?? {
                ...created,
                chunkCount,
            }
        );
    };

    // SuperAdmin Update: Update MongoDB fields, then either re-index text or toggle Qdrant flag.
    public updateDocument = async (
        actorId: string,
        docId: string,
        payload: {
            title?: string;
            category?: KnowledgeCategory;
            content?: string;
            tags?: string[];
            fileUrl?: string;
            fileKey?: string;
            clearFile?: boolean;
            isActive?: boolean;
        },
    ) => {
        const existing = await this.knowledgeBaseRepository.findDocumentById(docId);
        if (!existing) throw new NotFoundError('Knowledge base document not found');

        const updateData: Record<string, unknown> = { updatedBy: actorId };
        if (payload.title !== undefined) updateData.title = payload.title.trim();
        if (payload.category !== undefined) updateData.category = payload.category;
        if (payload.content !== undefined) updateData.content = payload.content.trim();
        if (payload.tags !== undefined) {
            updateData.tags = Array.from(
                new Set(payload.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)),
            );
        }
        if (payload.clearFile) {
            updateData.fileUrl = '';
            updateData.fileKey = '';
        } else {
            if (payload.fileUrl !== undefined) updateData.fileUrl = payload.fileUrl.trim();
            if (payload.fileKey !== undefined) updateData.fileKey = payload.fileKey.trim();
        }
        if (payload.isActive !== undefined) updateData.isActive = payload.isActive;

        const updated = await this.knowledgeBaseRepository.updateDocumentById(docId, updateData);
        if (!updated) throw new NotFoundError('Knowledge base document not found');

        if (payload.clearFile || (payload.fileUrl !== undefined && payload.fileUrl !== existing.fileUrl)) {
            await this.s3Helper.deleteIfReplaced(
                existing.fileKey || existing.fileUrl,
                payload.clearFile ? '' : payload.fileKey || payload.fileUrl,
            );
        }

        const needsReindex =
            payload.title !== undefined ||
            payload.category !== undefined ||
            payload.content !== undefined ||
            payload.tags !== undefined;

        // Re-embed only when text/title/category/tags changed; otherwise just flip active flag in Qdrant.
        if (needsReindex) {
            await this.indexDocument(updated);
        } else if (payload.isActive !== undefined) {
            await this.ragPipeline.setDocumentActive(docId, payload.isActive);
        }

        return (await this.knowledgeBaseRepository.findDocumentById(docId)) ?? updated;
    };

    // SuperAdmin Delete: Remove document from MongoDB and delete its vectors from Qdrant.
    public deleteDocument = async (docId: string): Promise<void> => {
        const deleted = await this.knowledgeBaseRepository.deleteDocumentById(docId);
        if (!deleted) throw new NotFoundError('Knowledge base document not found');
        await Promise.all([
            this.ragPipeline.deleteDocument(docId),
            this.s3Helper.deleteByUrlOrKey(deleted.fileKey || deleted.fileUrl),
        ]);
    };

    // SuperAdmin Re-index: Rebuild Qdrant vectors for every document in the Knowledge Base.
    public reindexAllDocuments = async (): Promise<{ documentsIndexed: number; chunksIndexed: number }> => {
        const docs = await this.knowledgeBaseRepository.findAllDocuments();
        let chunksIndexed = 0;
        for (const doc of docs) {
            chunksIndexed += await this.indexDocument(doc);
        }
        return { documentsIndexed: docs.length, chunksIndexed };
    };

    // SuperAdmin Seed: Insert default starter FAQs once and index each into Qdrant.
    public seedStarterKnowledgeBase = async (
        actorId: string,
    ): Promise<{ createdCount: number; skippedCount: number }> => {
        let createdCount = 0;
        let skippedCount = 0;

        for (const item of STARTER_KNOWLEDGE_DOCUMENTS) {
            const existing = await this.knowledgeBaseRepository.findDocumentBySourceKey(item.sourceKey);
            if (existing) {
                skippedCount++;
                continue;
            }
            const created = await this.knowledgeBaseRepository.createDocument({
                title: item.title,
                category: item.category,
                sourceType: 'manual',
                sourceKey: item.sourceKey,
                content: item.content,
                tags: item.tags,
                isActive: true,
                createdBy: actorId,
                updatedBy: actorId,
            });
            await this.indexDocument(created);
            createdCount++;
        }

        return { createdCount, skippedCount };
    };

    // SuperAdmin Catalog Sync: Pull live branches & menus from MongoDB and index them into Qdrant.
    public syncCatalogToKnowledgeBase = async (
        actorId: string,
    ): Promise<{ syncedDocuments: number; totalChunks: number }> => {
        const [branches, menus] = await Promise.all([
            this.knowledgeBaseRepository.findActiveBranchesForSync(),
            this.knowledgeBaseRepository.findActiveMenusForSync(),
        ]);

        const branchPayload = buildCatalogBranchSyncDocument(branches);
        const menuPayload = buildCatalogMenuSyncDocument(menus);

        const upsertCatalogDoc = async (
            sourceKey: string,
            category: KnowledgeCategory,
            data: { title: string; content: string; tags: string[] },
        ): Promise<number> => {
            const existing = await this.knowledgeBaseRepository.findDocumentBySourceKey(sourceKey);
            const doc = existing
                ? await this.knowledgeBaseRepository.updateDocumentById(existing._id.toString(), {
                      title: data.title,
                      category,
                      sourceType: 'branch_sync',
                      content: data.content,
                      tags: data.tags,
                      isActive: true,
                      updatedBy: actorId,
                  })
                : await this.knowledgeBaseRepository.createDocument({
                      title: data.title,
                      category,
                      sourceType: 'branch_sync',
                      sourceKey,
                      content: data.content,
                      tags: data.tags,
                      isActive: true,
                      createdBy: actorId,
                      updatedBy: actorId,
                  });
            return doc ? await this.indexDocument(doc) : 0;
        };

        const branchChunks = await upsertCatalogDoc('sync:branches', 'branches', branchPayload);
        const menuChunks = await upsertCatalogDoc('sync:menu', 'menu', menuPayload);

        return { syncedDocuments: 2, totalChunks: branchChunks + menuChunks };
    };
}
