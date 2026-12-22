import express, { Router } from 'express';
import { container } from 'tsyringe';
import { PERMISSIONS } from '../constants';
import { ChatbotController } from '../controllers';
import {
    auth,
    checkCurrentUser,
    rateLimiter,
    uploadKnowledgeFileMiddleware,
    validateRequest,
} from '../middlewares';
import { UserRole } from '../types';
import {
    askChatbotSchema,
    createKnowledgeDocumentSchema,
    knowledgeBaseQuerySchema,
    mongoIdParamsSchema,
    parseKnowledgeFileBodySchema,
    updateGeminiModelSchema,
    updateKnowledgeDocumentSchema,
} from '../validations';

const chatbotController = container.resolve(ChatbotController);
const router: Router = express.Router();

// Customer & public chatbot Q&A endpoints
// Return quick clickable question prompts based on active KB titles
router.get(
    '/suggestions',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    chatbotController.getSuggestions,
);

// Ask the RAG chatbot a question (searches Qdrant + answers via Gemini)
router.post(
    '/ask',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ body: askChatbotSchema }),
    chatbotController.askQuestion,
);

// SuperAdmin-only Knowledge Base management endpoints
// List Knowledge Base documents with pagination, filters, and Qdrant stats
router.get(
    '/admin/knowledge-base',
    checkCurrentUser,
    auth(PERMISSIONS.KNOWLEDGE_BASE_READ, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: knowledgeBaseQuerySchema }),
    chatbotController.listDocuments,
);

// Extract text from uploaded PDF, TXT, MD, DOC, DOCX, or CSV files for KB creation
// Supports either JSON `{ fileKey, fileName }` (after direct frontend S3 upload) or multipart fallback.
router.post(
    '/admin/knowledge-base/parse-file',
    checkCurrentUser,
    auth(PERMISSIONS.KNOWLEDGE_BASE_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    (req, res, next) => {
        if (req.is('multipart/form-data')) {
            uploadKnowledgeFileMiddleware(req, res, next);
            return;
        }
        validateRequest({ body: parseKnowledgeFileBodySchema })(req, res, next);
    },
    chatbotController.parseDocumentFile,
);

// Create a new document and index its vectors in Qdrant
router.post(
    '/admin/knowledge-base',
    checkCurrentUser,
    auth(PERMISSIONS.KNOWLEDGE_BASE_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({ body: createKnowledgeDocumentSchema }),
    chatbotController.createDocument,
);

// Re-embed and re-index all Knowledge Base documents into Qdrant
router.post(
    '/admin/knowledge-base/reindex',
    checkCurrentUser,
    auth(PERMISSIONS.KNOWLEDGE_BASE_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    chatbotController.reindexAll,
);

// Seed default starter FAQs into Knowledge Base and Qdrant
router.post(
    '/admin/knowledge-base/seed-starter',
    checkCurrentUser,
    auth(PERMISSIONS.KNOWLEDGE_BASE_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    chatbotController.seedStarter,
);

// Sync active restaurants and menu dishes into Knowledge Base and Qdrant
router.post(
    '/admin/knowledge-base/sync-catalog',
    checkCurrentUser,
    auth(PERMISSIONS.KNOWLEDGE_BASE_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    chatbotController.syncCatalog,
);

// Update active Gemini model for RAG answers
router.patch(
    '/admin/model',
    checkCurrentUser,
    auth(PERMISSIONS.KNOWLEDGE_BASE_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ body: updateGeminiModelSchema }),
    chatbotController.updateGeminiModel,
);

// Update document content or toggle active status in MongoDB and Qdrant
router.patch(
    '/admin/knowledge-base/:docId',
    checkCurrentUser,
    auth(PERMISSIONS.KNOWLEDGE_BASE_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    validateRequest({
        params: mongoIdParamsSchema('docId'),
        body: updateKnowledgeDocumentSchema,
    }),
    chatbotController.updateDocument,
);

// Delete document from MongoDB and remove its vectors from Qdrant
router.delete(
    '/admin/knowledge-base/:docId',
    checkCurrentUser,
    auth(PERMISSIONS.KNOWLEDGE_BASE_MANAGE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ params: mongoIdParamsSchema('docId') }),
    chatbotController.deleteDocument,
);

export { router as chatbotRoutes };
