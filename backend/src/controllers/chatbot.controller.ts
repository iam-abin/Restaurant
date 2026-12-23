import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { DEFAULT_LIMIT_VALUE, DEFAULT_PAGE_VALUE, HTTP_STATUS_CODE } from '../constants';
import { NotAuthorizedError, BadRequestError } from '../errors';
import { parseKnowledgeFile } from '../helpers/knowledge-file-parser.helper';
import { S3Helper } from '../helpers/s3.helper';
import { ChatbotService } from '../services';
import { IChatHistoryMessage, KnowledgeCategory, KnowledgeSourceType, UserRole } from '../types';
import { createSuccessResponse } from '../utils';

@autoInjectable()
export class ChatbotController {
    constructor(
        private readonly chatbotService: ChatbotService,
        private readonly s3Helper: S3Helper = new S3Helper(),
    ) {}

    // Handle customer chat question and return grounded RAG answer + citations
    public askQuestion = async (req: Request, res: Response): Promise<void> => {
        const { message, history } = req.body as {
            message: string;
            history?: IChatHistoryMessage[];
        };
        const result = await this.chatbotService.askQuestion({
            message,
            history,
            allowAdminBypass: req.currentUser?.role === UserRole.SUPER_ADMIN,
        });
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Answer generated successfully', result));
    };

    // Return starter question chips for the chat widget
    public getSuggestions = async (_req: Request, res: Response): Promise<void> => {
        const suggestions = await this.chatbotService.getSuggestedQuestions();
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Suggested questions fetched successfully', { suggestions }),
        );
    };

    // List Knowledge Base documents + Qdrant stats for SuperAdmin
    public listDocuments = async (req: Request, res: Response): Promise<void> => {
        const {
            page = DEFAULT_PAGE_VALUE,
            limit = DEFAULT_LIMIT_VALUE,
            search,
            category,
            isActive,
        } = req.query as unknown as {
            page?: number;
            limit?: number;
            search?: string;
            category?: KnowledgeCategory;
            isActive?: boolean;
        };
        const result = await this.chatbotService.listDocuments({
            page: Number(page) || DEFAULT_PAGE_VALUE,
            limit: Number(limit) || DEFAULT_LIMIT_VALUE,
            search,
            category,
            isActive,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Knowledge base documents fetched successfully', result),
        );
    };

    // Parse uploaded .pdf, .txt, .md, .doc, .docx, or .csv file (from S3 key or direct upload) into editable KB text
    public parseDocumentFile = async (req: Request, res: Response): Promise<void> => {
        const { fileKey, fileName } = (req.body ?? {}) as { fileKey?: string; fileName?: string };

        if (fileKey) {
            const buffer = await this.s3Helper.getObjectBuffer(fileKey);
            const parsed = await parseKnowledgeFile(buffer, fileName || fileKey);
            res.status(HTTP_STATUS_CODE.OK).json(
                createSuccessResponse('Document text extracted successfully', {
                    ...parsed,
                    fileKey,
                    fileUrl: this.s3Helper.buildPublicUrl(fileKey),
                }),
            );
            return;
        }

        if (!req.file) {
            throw new BadRequestError('Please upload a document file or provide an S3 fileKey');
        }
        const parsed = await parseKnowledgeFile(req.file.buffer, req.file.originalname);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Document text extracted successfully', parsed),
        );
    };

    // Save a new Knowledge Base document and index it into Qdrant
    public createDocument = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser?.userId) throw new NotAuthorizedError('Cannot access protected route');
        const payload = req.body as {
            title: string;
            category: KnowledgeCategory;
            sourceType?: KnowledgeSourceType;
            content: string;
            tags?: string[];
            fileUrl?: string;
            fileKey?: string;
            isActive?: boolean;
        };
        const doc = await this.chatbotService.createDocument(req.currentUser.userId, payload);
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse('Knowledge base document created and indexed', doc),
        );
    };

    // Update an existing Knowledge Base document (re-indexes or toggles active status)
    public updateDocument = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser?.userId) throw new NotAuthorizedError('Cannot access protected route');
        const { docId } = req.params;
        const payload = req.body as {
            title?: string;
            category?: KnowledgeCategory;
            content?: string;
            tags?: string[];
            fileUrl?: string;
            fileKey?: string;
            clearFile?: boolean;
            isActive?: boolean;
        };
        const doc = await this.chatbotService.updateDocument(req.currentUser.userId, docId, payload);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Knowledge base document updated successfully', doc),
        );
    };

    // Delete a Knowledge Base document and remove its vectors from Qdrant
    public deleteDocument = async (req: Request, res: Response): Promise<void> => {
        const { docId } = req.params;
        await this.chatbotService.deleteDocument(docId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Knowledge base document deleted successfully'),
        );
    };

    // Rebuild Qdrant vectors for all stored Knowledge Base documents
    public reindexAll = async (_req: Request, res: Response): Promise<void> => {
        const result = await this.chatbotService.reindexAllDocuments();
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Knowledge base re-indexed successfully', result),
        );
    };

    // Load built-in starter FAQ documents into Knowledge Base and Qdrant
    public seedStarter = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser?.userId) throw new NotAuthorizedError('Cannot access protected route');
        const result = await this.chatbotService.seedStarterKnowledgeBase(req.currentUser.userId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Starter FAQs loaded into knowledge base', result),
        );
    };

    // Sync active branches & menu items from MongoDB into Knowledge Base and Qdrant
    public syncCatalog = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser?.userId) throw new NotAuthorizedError('Cannot access protected route');
        const result = await this.chatbotService.syncCatalogToKnowledgeBase(req.currentUser.userId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Active branches and menu items synced to knowledge base', result),
        );
    };

    // Update the configured Gemini chat model stored in database
    public updateGeminiModel = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser?.userId) throw new NotAuthorizedError('Cannot access protected route');
        const { model } = req.body as { model: string };
        const result = await this.chatbotService.updateGeminiModel(req.currentUser.userId, model);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Gemini model updated successfully', result),
        );
    };
}
