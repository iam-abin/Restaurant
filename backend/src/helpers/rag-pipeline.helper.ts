import crypto from 'crypto';
import { QdrantClient } from '@qdrant/js-client-rest';
import { Document } from '@langchain/core/documents';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings } from '@langchain/google-genai';
import { QdrantVectorStore } from '@langchain/qdrant';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { singleton } from 'tsyringe';
import { appConfig } from '../config/app-config';
import {
    RAG_ACTIVE_DOCS_FILTER,
    RAG_CHUNK_OVERLAP,
    RAG_CHUNK_SIZE,
    RAG_DEFAULT_GEMINI_MODEL,
    RAG_EMBEDDING_MODEL,
    RAG_EMBED_BATCH_SIZE,
    RAG_MIN_SIMILARITY_SCORE,
} from '../constants';
import { BadRequestError } from '../errors';
import { IChatHistoryMessage, IQdrantStatusSummary, IRagSourceCitation, KnowledgeCategory } from '../types';
import { formatErrorReason, winstonLogError } from '../utils';

export interface RagIndexDocumentInput {
    documentId: string;
    title: string;
    category: KnowledgeCategory;
    content: string;
    tags?: string[];
    isActive: boolean;
}

export interface RagAnswerResult {
    answer: string;
    sources: IRagSourceCitation[];
    confidence: number;
}

export interface RagPipelineDeps {
    client?: QdrantClient;
    embeddings?: GoogleGenerativeAIEmbeddings;
    vectorStore?: QdrantVectorStore;
    invokeLlm?: (input: { question: string; context: string; history: string }) => Promise<string>;
}

const toQdrantPointId = (documentId: string, chunkIndex: number): string => {
    const hash = crypto.createHash('sha256').update(`${documentId}:${chunkIndex}`).digest('hex');
    return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

const extractVectorSize = (vectorsConfig: unknown): number | undefined => {
    if (!vectorsConfig || typeof vectorsConfig !== 'object') return undefined;
    const record = vectorsConfig as Record<string, unknown>;
    return typeof record.size === 'number' ? record.size : undefined;
};

const buildSnippet = (content: string, maxLen: number = 180): string => {
    const singleLine = content.replace(/\s+/g, ' ').trim();
    return singleLine.length <= maxLen ? singleLine : `${singleLine.slice(0, maxLen - 3)}...`;
};

const DOCUMENT_FILTER = (documentId: string) => ({
    must: [{ key: 'metadata.documentId', match: { value: documentId } }],
});

@singleton()
export class RagPipelineHelper {
    private client: QdrantClient | null = null;
    private clientSignature = '';
    private indexesReady = false;
    private depsOverride: RagPipelineDeps | null = null;

    // -------------------------------------------------------------------------
    // Setup & Client Helpers
    // -------------------------------------------------------------------------

    // Zero-arg constructor so tsyringe DI can resolve this singleton automatically.
    constructor() {}

    // Helper for unit tests to inject mocked Qdrant/embeddings/LLM clients.
    public static createForTest(deps: RagPipelineDeps): RagPipelineHelper {
        const instance = new RagPipelineHelper();
        instance.depsOverride = deps;
        return instance;
    }

    private getApiKey = (): string => {
        const apiKey = appConfig.GEMINI_API_KEY?.trim();
        if (!apiKey) {
            throw new BadRequestError('GEMINI_API_KEY is not configured in environment variables');
        }
        return apiKey;
    };

    private getModelName = (modelOverride?: string): string => {
        return modelOverride?.trim() || RAG_DEFAULT_GEMINI_MODEL;
    };

    private getBaseUrl = (): string => {
        return (appConfig.QDRANT_URL || 'http://localhost:6333').trim().replace(/\/+$/, '');
    };

    private getCollectionName = (): string => {
        return (appConfig.QDRANT_COLLECTION_NAME || 'restro_knowledge_base').trim();
    };

    private getQdrantClient = (): QdrantClient => {
        if (this.depsOverride?.client) return this.depsOverride.client;
        const url = this.getBaseUrl();
        const apiKey = appConfig.QDRANT_API_KEY?.trim() || '';
        const signature = `${url}::${apiKey}`;
        if (!this.client || this.clientSignature !== signature) {
            this.client = new QdrantClient({
                url,
                ...(apiKey ? { apiKey } : {}),
                timeout: 8000,
                checkCompatibility: false,
            });
            this.clientSignature = signature;
            this.indexesReady = false;
        }
        return this.client;
    };

    private createEmbeddings = (): GoogleGenerativeAIEmbeddings => {
        if (this.depsOverride?.embeddings) return this.depsOverride.embeddings;
        return new GoogleGenerativeAIEmbeddings({
            apiKey: this.getApiKey(),
            model: RAG_EMBEDDING_MODEL,
        });
    };

    private createVectorStore = (embeddings?: GoogleGenerativeAIEmbeddings): QdrantVectorStore => {
        if (this.depsOverride?.vectorStore) return this.depsOverride.vectorStore;
        return new QdrantVectorStore(embeddings ?? this.createEmbeddings(), {
            client: this.getQdrantClient(),
            collectionName: this.getCollectionName(),
        });
    };

    // Wrap Qdrant & Gemini SDK errors with clear target details so error logs explain why a request failed.
    private runWithContext = async <T>(
        service: 'Qdrant' | 'Gemini',
        action: string,
        fn: () => Promise<T>,
        modelOverride?: string,
    ): Promise<T> => {
        try {
            return await fn();
        } catch (error: unknown) {
            if (error instanceof BadRequestError) throw error;
            const target =
                service === 'Qdrant'
                    ? `url=${this.getBaseUrl()}, collection=${this.getCollectionName()}`
                    : `model=${action.includes('embed') ? RAG_EMBEDDING_MODEL : this.getModelName(modelOverride)}`;
            const detail = formatErrorReason(error);
            const hint =
                service === 'Qdrant' && detail.includes('ECONNREFUSED')
                    ? ' — Qdrant server is not reachable. Start Qdrant locally or set QDRANT_URL in .env.'
                    : '';
            const wrapped = new Error(`${service} ${action} failed (${target}): ${detail}${hint}`);
            (wrapped as Error & { cause?: unknown }).cause = error;
            throw wrapped;
        }
    };

    // Step 1 (Collection Setup): Make sure Qdrant collection & filter indexes exist
    // and match the current embedding vector size.
    private ensureCollection = async (vectorSize: number): Promise<void> => {
        const client = this.getQdrantClient();
        const collectionName = this.getCollectionName();
        const { exists } = await client.collectionExists(collectionName);
        let recreate = !exists;

        // If an old collection has a different vector dimension, recreate it cleanly.
        if (exists) {
            const info = await client.getCollection(collectionName);
            const existingSize = extractVectorSize(info.config?.params?.vectors);
            if (existingSize && existingSize !== vectorSize) {
                await client.deleteCollection(collectionName);
                recreate = true;
                this.indexesReady = false;
            }
        }

        if (recreate) {
            await client.createCollection(collectionName, {
                vectors: { size: vectorSize, distance: 'Cosine' },
            });
        }

        // Create Qdrant payload indexes once so filtering by documentId / isActive works fast.
        if (!this.indexesReady) {
            await Promise.all([
                client.createPayloadIndex(collectionName, {
                    field_name: 'metadata.documentId',
                    field_schema: 'keyword',
                    wait: true,
                }),
                client.createPayloadIndex(collectionName, {
                    field_name: 'metadata.isActive',
                    field_schema: 'bool',
                    wait: true,
                }),
            ]);
            this.indexesReady = true;
        }
    };

    // -------------------------------------------------------------------------
    // Indexing Flow: Text -> Chunks -> Gemini Embeddings -> Qdrant Vectors
    // -------------------------------------------------------------------------
    public indexDocument = async (input: RagIndexDocumentInput): Promise<number> => {
        const embeddings = this.createEmbeddings();
        const vectorStore = this.createVectorStore(embeddings);

        // Step 1: Split long text into overlapping chunks so context isn't cut mid-sentence.
        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: RAG_CHUNK_SIZE,
            chunkOverlap: RAG_CHUNK_OVERLAP,
        });
        const chunks = await splitter.splitText(input.content.trim());

        // Step 2: Attach document metadata to every chunk for Qdrant filtering and citations.
        const docs = chunks.map(
            (chunkText, chunkIndex) =>
                new Document({
                    pageContent: chunkText,
                    metadata: {
                        documentId: input.documentId,
                        documentTitle: input.title,
                        category: input.category,
                        chunkIndex,
                        tags: input.tags ?? [],
                        isActive: input.isActive,
                    },
                }),
        );

        const filter = DOCUMENT_FILTER(input.documentId);
        const { exists } = await this.runWithContext('Qdrant', 'collectionExists', () =>
            this.getQdrantClient().collectionExists(this.getCollectionName()),
        );

        // If document has no chunks left, remove any old vectors and exit early.
        if (docs.length === 0) {
            if (exists) {
                await this.runWithContext('Qdrant', 'deleteDocumentChunks', () =>
                    vectorStore.delete({ filter }),
                );
            }
            return 0;
        }

        // Step 3: Turn chunks into embeddings in paced batches and verify no empty vectors were returned.
        // (@langchain/google-genai wraps batchEmbedContents with Promise.allSettled and returns [] on 429/errors.)
        const vectors = await this.runWithContext('Gemini', 'embedDocuments', () =>
            this.embedChunksWithValidation(embeddings, chunks),
        );

        // Step 4: Ensure Qdrant collection exists with matching dimension & indexes.
        await this.runWithContext('Qdrant', 'ensureCollection', () =>
            this.ensureCollection(vectors[0].length),
        );

        // Step 5: Remove stale chunks for this document and save the new vectors in Qdrant.
        await this.runWithContext('Qdrant', 'upsertVectors', async () => {
            await vectorStore.delete({ filter });
            await vectorStore.addVectors(vectors, docs, {
                ids: docs.map((_, idx) => toQdrantPointId(input.documentId, idx)),
            });
        });

        return docs.length;
    };

    private embedChunksWithValidation = async (
        embeddings: GoogleGenerativeAIEmbeddings,
        chunks: string[],
    ): Promise<number[][]> => {
        const allVectors: number[][] = [];

        for (let i = 0; i < chunks.length; i += RAG_EMBED_BATCH_SIZE) {
            const batch = chunks.slice(i, i + RAG_EMBED_BATCH_SIZE);
            const batchVectors = await embeddings.embedDocuments(batch);
            const hasEmptyVector =
                !Array.isArray(batchVectors) ||
                batchVectors.length !== batch.length ||
                batchVectors.some((vec) => !Array.isArray(vec) || vec.length === 0);

            if (hasEmptyVector) {
                await this.throwUnderlyingEmbeddingError(embeddings, batch[0]);
            }

            allVectors.push(...batchVectors);
        }

        return allVectors;
    };

    private throwUnderlyingEmbeddingError = async (
        embeddings: GoogleGenerativeAIEmbeddings,
        sampleText: string,
    ): Promise<never> => {
        try {
            if (typeof embeddings.embedQuery === 'function') {
                await embeddings.embedQuery(sampleText);
            }
        } catch (probeError: unknown) {
            const reason = formatErrorReason(probeError);
            winstonLogError(new Error(`Gemini embedding failed (model=${RAG_EMBEDDING_MODEL}): ${reason}`));
            if (reason.includes('429') || reason.toLowerCase().includes('quota')) {
                throw new BadRequestError(
                    'Gemini embedding rate limit reached (free tier allows ~100 chunks/min). Please wait ~60 seconds and click Re-index, or split into smaller documents.',
                );
            }
            throw new BadRequestError(`Gemini embedding failed: ${reason}`);
        }

        winstonLogError(
            new Error(
                `Gemini embedDocuments returned empty vector(s) (model=${RAG_EMBEDDING_MODEL}), likely due to rate limit or batch rejection.`,
            ),
        );
        throw new BadRequestError(
            'Gemini embedding rate limit reached while indexing this document. Please wait ~60 seconds and click Re-index, or split into smaller documents.',
        );
    };

    // Pause or resume a document directly in Qdrant metadata without re-embedding.
    public setDocumentActive = async (documentId: string, isActive: boolean): Promise<void> => {
        const client = this.getQdrantClient();
        const collectionName = this.getCollectionName();
        await this.runWithContext('Qdrant', 'setDocumentActive', async () => {
            const { exists } = await client.collectionExists(collectionName);
            if (!exists) return;

            await client.setPayload(collectionName, {
                wait: true,
                key: 'metadata',
                payload: { isActive },
                filter: DOCUMENT_FILTER(documentId),
            });
        });
    };

    // Remove all stored Qdrant vectors belonging to a deleted document.
    public deleteDocument = async (documentId: string): Promise<void> => {
        const client = this.getQdrantClient();
        await this.runWithContext('Qdrant', 'deleteDocument', async () => {
            const { exists } = await client.collectionExists(this.getCollectionName());
            if (!exists) return;

            const vectorStore = this.createVectorStore();
            await vectorStore.delete({ filter: DOCUMENT_FILTER(documentId) });
        });
    };

    // -------------------------------------------------------------------------
    // Generation Step: Build Prompt -> Call Gemini Chat LLM -> Parse Plain Text
    // -------------------------------------------------------------------------
    private invokeRagChain = async (params: {
        question: string;
        context: string;
        history: string;
        modelName?: string;
    }): Promise<string> => {
        if (this.depsOverride?.invokeLlm) {
            return this.depsOverride.invokeLlm(params);
        }

        const resolvedModel = this.getModelName(params.modelName);

        // Configure Gemini chat model using API key from .env and model selected by SuperAdmin.
        // Disable thinking budget for Flash models for low-latency Q&A while keeping ample output tokens.
        const llm = new ChatGoogleGenerativeAI({
            apiKey: this.getApiKey(),
            model: resolvedModel,
            temperature: 0.2,
            maxOutputTokens: 1024,
            ...(resolvedModel.includes('flash') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        });

        // System prompt keeps Gemini grounded strictly in the retrieved Knowledge Base context.
        const prompt = ChatPromptTemplate.fromMessages([
            [
                'system',
                [
                    'You are Restro Assistant, a helpful customer support assistant for a restaurant ordering platform.',
                    'Answer the question directly and completely using ONLY the provided Knowledge Base context below.',
                    'Never stop after a lead-in phrase like "Here is..." — always include the full answer in clear, concise sentences or short bullet points.',
                    'If the context does not cover part of the question, clearly say so and suggest using Raise a Ticket or Contact Us.',
                    '',
                    'Knowledge Base Context:',
                    '{context}',
                ].join('\n'),
            ],
            ['human', '{historySection}Customer Question: {question}'],
        ]);

        // Run the LangChain pipeline: prompt -> Gemini LLM -> string response.
        const chain = prompt.pipe(llm).pipe(new StringOutputParser());
        const historySection = params.history ? `Recent Conversation:\n${params.history}\n\n` : '';

        return (
            await chain.invoke({
                context: params.context,
                historySection,
                question: params.question,
            })
        ).trim();
    };

    // -------------------------------------------------------------------------
    // Query Flow: Embed Question -> Search Qdrant -> Generate Grounded Answer
    // -------------------------------------------------------------------------
    public askQuestion = async (params: {
        query: string;
        history?: IChatHistoryMessage[];
        modelName?: string;
    }): Promise<RagAnswerResult> => {
        const vectorStore = this.createVectorStore();
        const rawResults = await this.runWithContext('Qdrant', 'similaritySearch', async () => {
            const { exists } = await this.getQdrantClient().collectionExists(this.getCollectionName());
            return exists
                ? await vectorStore.similaritySearchWithScore(params.query, 4, RAG_ACTIVE_DOCS_FILTER)
                : [];
        });

        // Step 2: Keep only chunks above our minimum similarity score.
        const results = rawResults.filter(([, score]) => score >= RAG_MIN_SIMILARITY_SCORE);

        // If nothing relevant matched, return a polite message instead of guessing.
        if (results.length === 0) {
            return {
                answer: 'No exact answer was found in our knowledge base yet. Please try rephrasing your question, or reach out via Contact Us / Raise a Ticket for direct help from our support team.',
                sources: [],
                confidence: 0,
            };
        }

        // Step 3: Combine matched chunks and recent chat history into prompt context.
        const context = results
            .map(([doc], idx) => {
                const title = String(doc.metadata?.documentTitle || 'Knowledge Document');
                const category = String(doc.metadata?.category || 'general');
                return `[Source ${idx + 1}: ${title} (${category})]\n${doc.pageContent}`;
            })
            .join('\n\n');

        const recentHistory = (params.history ?? [])
            .slice(-4)
            .map((msg) => `${msg.role === 'user' ? 'Customer' : 'Assistant'}: ${msg.content}`)
            .join('\n');

        // Step 4: Ask Gemini to answer strictly from the retrieved context.
        const answer = await this.runWithContext(
            'Gemini',
            'generateAnswer',
            () =>
                this.invokeRagChain({
                    question: params.query,
                    context,
                    history: recentHistory,
                    modelName: params.modelName,
                }),
            params.modelName,
        );

        // Step 5: Collect unique document citations to show below the chatbot reply.
        const seenDocs = new Set<string>();
        const sources: IRagSourceCitation[] = [];
        for (const [doc, score] of results) {
            const docId = String(doc.metadata?.documentId || '');
            if (!docId || seenDocs.has(docId)) continue;
            seenDocs.add(docId);
            sources.push({
                documentId: docId,
                title: String(doc.metadata?.documentTitle || 'Knowledge Document'),
                category: (doc.metadata?.category || 'general') as KnowledgeCategory,
                snippet: buildSnippet(doc.pageContent),
                score: Number(Math.min(1, Math.max(0, score)).toFixed(4)),
            });
        }

        const topScore = results[0][1];
        return {
            answer,
            sources,
            confidence: Number(Math.min(1, Math.max(0, topScore)).toFixed(4)),
        };
    };

    // Fetch live Qdrant connection and vector count for the SuperAdmin dashboard.
    public getStatus = async (): Promise<IQdrantStatusSummary> => {
        const url = this.getBaseUrl();
        const collectionName = this.getCollectionName();
        const client = this.getQdrantClient();

        try {
            const { exists } = await client.collectionExists(collectionName);
            if (!exists) {
                return { url, collectionName, connected: true, pointsCount: 0 };
            }
            const info = await client.getCollection(collectionName);
            return {
                url,
                collectionName,
                connected: true,
                pointsCount: info.points_count ?? 0,
                vectorSize: extractVectorSize(info.config?.params?.vectors),
            };
        } catch {
            return { url, collectionName, connected: false, pointsCount: 0 };
        }
    };
}
