import makeApiCall from '../apiCall';
import chatbotApiUrls from '../urls/chatbot';
import { IResponse } from '../../types/api';
import {
    IChatbotAskResponse,
    IChatHistoryMessage,
    IKnowledgeBaseListResponse,
    IKnowledgeDocument,
    IParsedKnowledgeFile,
    KnowledgeCategory,
    KnowledgeSourceType,
} from '../../types';

export const askChatbotApi = async (payload: {
    message: string;
    history?: IChatHistoryMessage[];
}): Promise<IResponse<IChatbotAskResponse>> => {
    return await makeApiCall<IChatbotAskResponse>('post', chatbotApiUrls.askUrl, payload);
};

export const getChatbotSuggestionsApi = async (): Promise<IResponse<{ suggestions: string[] }>> => {
    return await makeApiCall<{ suggestions: string[] }>('get', chatbotApiUrls.suggestionsUrl);
};

export const getKnowledgeBaseDocsApi = async (params: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    isActive?: string;
}): Promise<IResponse<IKnowledgeBaseListResponse>> => {
    return await makeApiCall<IKnowledgeBaseListResponse>('get', chatbotApiUrls.adminKnowledgeBaseUrl, params);
};

export const parseKnowledgeBaseFileApi = async (params: {
    fileKey: string;
    fileName: string;
}): Promise<IResponse<IParsedKnowledgeFile>> => {
    return await makeApiCall<IParsedKnowledgeFile>(
        'post',
        chatbotApiUrls.adminKnowledgeBaseParseFileUrl,
        params,
    );
};

export const createKnowledgeBaseDocApi = async (payload: {
    title: string;
    category: KnowledgeCategory;
    sourceType?: KnowledgeSourceType;
    content: string;
    tags?: string[];
    fileUrl?: string;
    fileKey?: string;
    isActive?: boolean;
}): Promise<IResponse<IKnowledgeDocument>> => {
    return await makeApiCall<IKnowledgeDocument>('post', chatbotApiUrls.adminKnowledgeBaseUrl, payload);
};

export const updateKnowledgeBaseDocApi = async (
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
): Promise<IResponse<IKnowledgeDocument>> => {
    return await makeApiCall<IKnowledgeDocument>(
        'patch',
        chatbotApiUrls.adminKnowledgeBaseDocUrl(docId),
        payload,
    );
};

export const deleteKnowledgeBaseDocApi = async (docId: string): Promise<IResponse<null>> => {
    return await makeApiCall<null>('delete', chatbotApiUrls.adminKnowledgeBaseDocUrl(docId));
};

export const reindexKnowledgeBaseApi = async (): Promise<
    IResponse<{ documentsIndexed: number; chunksIndexed: number }>
> => {
    return await makeApiCall<{ documentsIndexed: number; chunksIndexed: number }>(
        'post',
        chatbotApiUrls.adminReindexUrl,
    );
};

export const seedStarterKnowledgeBaseApi = async (): Promise<
    IResponse<{ createdCount: number; skippedCount: number }>
> => {
    return await makeApiCall<{ createdCount: number; skippedCount: number }>(
        'post',
        chatbotApiUrls.adminSeedStarterUrl,
    );
};

export const syncCatalogToKnowledgeBaseApi = async (): Promise<
    IResponse<{ syncedDocuments: number; totalChunks: number }>
> => {
    return await makeApiCall<{ syncedDocuments: number; totalChunks: number }>(
        'post',
        chatbotApiUrls.adminSyncCatalogUrl,
    );
};

export const updateChatbotModelApi = async (
    model: string,
): Promise<IResponse<{ geminiModel: string; availableModels: { value: string; label: string }[] }>> => {
    return await makeApiCall<{ geminiModel: string; availableModels: { value: string; label: string }[] }>(
        'patch',
        chatbotApiUrls.adminModelUrl,
        { model },
    );
};
