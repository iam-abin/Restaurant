import { z } from 'zod';
import { KNOWLEDGE_CATEGORIES } from '../types';
import {
    emptyToUndefined,
    enumSchema,
    optionalBooleanFromInput,
    optionalTrimmedString,
    paginationQuerySchema,
    trimmedString,
} from './common.validation';

const categoryEnum = enumSchema(
    KNOWLEDGE_CATEGORIES as unknown as readonly [string, ...string[]],
    'Category is required',
    `Category must be one of: ${KNOWLEDGE_CATEGORIES.join(', ')}`,
);

export const askChatbotSchema = z
    .object({
        message: trimmedString('Message', 2, 1000),
        history: z
            .array(
                z
                    .object({
                        role: z.enum(['user', 'assistant']),
                        content: trimmedString('History content', 1, 1000),
                    })
                    .strict(),
            )
            .max(10)
            .optional(),
    })
    .strict();

export const knowledgeBaseQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', 120),
        category: emptyToUndefined(categoryEnum.optional()),
        isActive: optionalBooleanFromInput('isActive'),
    })
    .strict();

export const createKnowledgeDocumentSchema = z
    .object({
        title: trimmedString('Title', 3, 160),
        category: categoryEnum,
        sourceType: z.enum(['manual', 'text_upload', 'file_upload', 'branch_sync']).optional(),
        content: trimmedString('Content', 10, 200000),
        tags: z
            .array(trimmedString('Tag', 1, 40))
            .max(20)
            .optional(),
        fileUrl: optionalTrimmedString('File URL', 2048),
        fileKey: optionalTrimmedString('File key', 512),
        isActive: optionalBooleanFromInput('isActive'),
    })
    .strict();

export const updateKnowledgeDocumentSchema = z
    .object({
        title: optionalTrimmedString('Title', 160, 3),
        category: emptyToUndefined(categoryEnum.optional()),
        content: optionalTrimmedString('Content', 200000, 10),
        tags: z
            .array(trimmedString('Tag', 1, 40))
            .max(20)
            .optional(),
        fileUrl: optionalTrimmedString('File URL', 2048),
        fileKey: optionalTrimmedString('File key', 512),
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
        fileKey: optionalTrimmedString('File key', 512),
        fileName: optionalTrimmedString('File name', 200),
    })
    .strict();
