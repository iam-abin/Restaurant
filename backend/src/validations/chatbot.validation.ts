import { z } from 'zod';
import { ALLOWED_GEMINI_MODELS } from '../constants';
import { KNOWLEDGE_CATEGORIES } from '../types';
import {
    emptyToUndefined,
    enumSchema,
    optionalBooleanFromInput,
    optionalTrimmedString,
    paginationQuerySchema,
    trimmedString,
} from './common.validation';
import {
    CHATBOT_HISTORY_CONTENT_MAX_LENGTH,
    CHATBOT_HISTORY_CONTENT_MIN_LENGTH,
    CHATBOT_MAX_HISTORY_MESSAGES,
    CHATBOT_MESSAGE_MAX_LENGTH,
    CHATBOT_MESSAGE_MIN_LENGTH,
    KB_CONTENT_MAX_LENGTH,
    KB_CONTENT_MIN_LENGTH,
    KB_MAX_TAGS,
    KB_SEARCH_MAX_LENGTH,
    KB_TAG_MAX_LENGTH,
    KB_TAG_MIN_LENGTH,
    KB_TITLE_MAX_LENGTH,
    KB_TITLE_MIN_LENGTH,
    MAX_FILE_NAME_LENGTH,
    MAX_S3_KEY_LENGTH,
    MAX_URL_LENGTH,
} from './validation-limits';

const categoryEnum = enumSchema(
    KNOWLEDGE_CATEGORIES as unknown as readonly [string, ...string[]],
    'Category is required',
    `Category must be one of: ${KNOWLEDGE_CATEGORIES.join(', ')}`,
);

export const askChatbotSchema = z
    .object({
        message: trimmedString('Message', CHATBOT_MESSAGE_MIN_LENGTH, CHATBOT_MESSAGE_MAX_LENGTH),
        history: z
            .array(
                z
                    .object({
                        role: z.enum(['user', 'assistant']),
                        content: trimmedString(
                            'History content',
                            CHATBOT_HISTORY_CONTENT_MIN_LENGTH,
                            CHATBOT_HISTORY_CONTENT_MAX_LENGTH,
                        ),
                    })
                    .strict(),
            )
            .max(CHATBOT_MAX_HISTORY_MESSAGES)
            .optional(),
    })
    .strict();

export const knowledgeBaseQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', KB_SEARCH_MAX_LENGTH),
        category: emptyToUndefined(categoryEnum.optional()),
        isActive: optionalBooleanFromInput('isActive'),
    })
    .strict();

export const createKnowledgeDocumentSchema = z
    .object({
        title: trimmedString('Title', KB_TITLE_MIN_LENGTH, KB_TITLE_MAX_LENGTH),
        category: categoryEnum,
        sourceType: z.enum(['manual', 'text_upload', 'file_upload', 'branch_sync']).optional(),
        content: trimmedString('Content', KB_CONTENT_MIN_LENGTH, KB_CONTENT_MAX_LENGTH),
        tags: z
            .array(trimmedString('Tag', KB_TAG_MIN_LENGTH, KB_TAG_MAX_LENGTH))
            .max(KB_MAX_TAGS)
            .optional(),
        fileUrl: optionalTrimmedString('File URL', MAX_URL_LENGTH),
        fileKey: optionalTrimmedString('File key', MAX_S3_KEY_LENGTH),
        isActive: optionalBooleanFromInput('isActive'),
    })
    .strict();

export const updateKnowledgeDocumentSchema = z
    .object({
        title: optionalTrimmedString('Title', KB_TITLE_MAX_LENGTH, KB_TITLE_MIN_LENGTH),
        category: emptyToUndefined(categoryEnum.optional()),
        content: optionalTrimmedString('Content', KB_CONTENT_MAX_LENGTH, KB_CONTENT_MIN_LENGTH),
        tags: z
            .array(trimmedString('Tag', KB_TAG_MIN_LENGTH, KB_TAG_MAX_LENGTH))
            .max(KB_MAX_TAGS)
            .optional(),
        fileUrl: optionalTrimmedString('File URL', MAX_URL_LENGTH),
        fileKey: optionalTrimmedString('File key', MAX_S3_KEY_LENGTH),
        clearFile: optionalBooleanFromInput('clearFile'),
        isActive: optionalBooleanFromInput('isActive'),
    })
    .strict()
    .refine(
        (data) =>
            data.title !== undefined ||
            data.category !== undefined ||
            data.content !== undefined ||
            data.tags !== undefined ||
            data.fileUrl !== undefined ||
            data.clearFile !== undefined ||
            data.isActive !== undefined,
        { message: 'Provide at least one field to update' },
    );

export const parseKnowledgeFileBodySchema = z
    .object({
        fileKey: optionalTrimmedString('File key', MAX_S3_KEY_LENGTH),
        fileName: optionalTrimmedString('File name', MAX_FILE_NAME_LENGTH),
    })
    .strict();

export const updateGeminiModelSchema = z
    .object({
        model: enumSchema(
            ALLOWED_GEMINI_MODELS,
            'Gemini model is required',
            `Unsupported model. Choose one of: ${ALLOWED_GEMINI_MODELS.join(', ')}`,
        ),
    })
    .strict();
