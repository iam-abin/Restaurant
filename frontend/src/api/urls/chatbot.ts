const CHATBOT_URL = '/chatbot';

const chatbotApiUrls = {
    askUrl: `${CHATBOT_URL}/ask`,
    suggestionsUrl: `${CHATBOT_URL}/suggestions`,
    adminKnowledgeBaseUrl: `${CHATBOT_URL}/admin/knowledge-base`,
    adminKnowledgeBaseParseFileUrl: `${CHATBOT_URL}/admin/knowledge-base/parse-file`,
    adminKnowledgeBaseDocUrl: (docId: string) => `${CHATBOT_URL}/admin/knowledge-base/${docId}`,
    adminReindexUrl: `${CHATBOT_URL}/admin/knowledge-base/reindex`,
    adminSeedStarterUrl: `${CHATBOT_URL}/admin/knowledge-base/seed-starter`,
    adminSyncCatalogUrl: `${CHATBOT_URL}/admin/knowledge-base/sync-catalog`,
    adminModelUrl: `${CHATBOT_URL}/admin/model`,
};

export default chatbotApiUrls;
