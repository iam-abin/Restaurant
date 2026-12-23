export type KnowledgeCategory = 'faq' | 'menu' | 'orders' | 'payments' | 'branches' | 'policies' | 'general';

export const KNOWLEDGE_CATEGORIES: { value: KnowledgeCategory; label: string }[] = [
    { value: 'faq', label: 'FAQ' },
    { value: 'menu', label: 'Menu & Dishes' },
    { value: 'orders', label: 'Orders & Delivery' },
    { value: 'payments', label: 'Payments & Refunds' },
    { value: 'branches', label: 'Branches & Timings' },
    { value: 'policies', label: 'Policies & Security' },
    { value: 'general', label: 'General' },
];

export type KnowledgeSourceType = 'manual' | 'text_upload' | 'file_upload' | 'branch_sync';

export interface IParsedKnowledgeFile {
    suggestedTitle: string;
    content: string;
    fileType: string;
    characterCount: number;
    truncated: boolean;
    fileKey?: string;
    fileUrl?: string;
}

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
    createdAt?: string;
    updatedAt?: string;
}

export interface IQdrantStatusSummary {
    url: string;
    collectionName: string;
    connected: boolean;
    pointsCount: number;
    vectorSize?: number;
}

export interface IGeminiModelOption {
    value: string;
    label: string;
}

export interface IKnowledgeBaseStats {
    totalDocs: number;
    activeDocs: number;
    totalChunks: number;
    llmEnabled: boolean;
    geminiModel?: string;
    availableModels?: IGeminiModelOption[];
    qdrant?: IQdrantStatusSummary;
}

export interface IKnowledgeBaseListResponse {
    documents: IKnowledgeDocument[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
    stats: IKnowledgeBaseStats;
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
