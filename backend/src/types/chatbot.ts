export type KnowledgeCategory = 'faq' | 'menu' | 'orders' | 'payments' | 'branches' | 'policies' | 'general';

export const KNOWLEDGE_CATEGORIES: readonly KnowledgeCategory[] = [
    'faq',
    'menu',
    'orders',
    'payments',
    'branches',
    'policies',
    'general',
] as const;

export type KnowledgeSourceType = 'manual' | 'text_upload' | 'file_upload' | 'branch_sync';

export interface IKnowledgeDocument {
    _id: string;
    title: string;
    category: KnowledgeCategory;
    sourceType: KnowledgeSourceType;
    sourceKey?: string;
    content: string;
    tags: string[];
    fileUrl?: string;
    fileKey?: string;
    isActive: boolean;
    chunkCount: number;
    createdBy?: string;
    updatedBy?: string;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface IChatHistoryMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface IRagSourceCitation {
    documentId: string;
    title: string;
    category: KnowledgeCategory;
    snippet: string;
    score: number;
}

export interface IChatbotAskResponse {
    answer: string;
    sources: IRagSourceCitation[];
    confidence: number;
    mode: 'gemini-rag';
    vectorStore: 'qdrant';
    suggestedQuestions: string[];
}

export interface IQdrantStatusSummary {
    url: string;
    collectionName: string;
    connected: boolean;
    pointsCount: number;
    vectorSize?: number;
}

export interface IKnowledgeBaseListQuery {
    page: number;
    limit: number;
    search?: string;
    category?: KnowledgeCategory;
    isActive?: boolean;
}
