import { z } from 'zod';
import { BLOG_STATUSES, BLOG_TEMPLATES } from '../types';
import {
    emptyToUndefined,
    enumSchema,
    optionalBooleanFromInput,
    optionalTrimmedString,
    paginationQuerySchema,
    trimmedString,
} from './common.validation';

const parseTagsInput = (val: unknown): unknown => {
    if (val === undefined || val === null || val === '') return undefined;
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') {
        const trimmed = val.trim();
        if (!trimmed) return [];
        if (trimmed.startsWith('[')) {
            try {
                return JSON.parse(trimmed) as unknown;
            } catch {
                // Fall back to comma-separated parsing
            }
        }
        return trimmed
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean);
    }
    return val;
};

const optionalTagsSchema = z.preprocess(
    parseTagsInput,
    z.array(z.string().trim().min(1).max(30)).max(10, 'Maximum 10 tags allowed').optional(),
);

const blogContentSchema = z
    .string({ error: 'Blog content is required' })
    .trim()
    .min(10, 'Blog content must be at least 10 characters long')
    .max(50000, 'Blog content must not exceed 50000 characters');

export const createBlogSchema = z
    .object({
        title: trimmedString('Blog title', 3, 160),
        excerpt: trimmedString('Excerpt', 10, 400),
        content: blogContentSchema,
        template: enumSchema(BLOG_TEMPLATES, 'Template is required', 'Invalid blog template'),
        category: optionalTrimmedString('Category', 50, 2),
        tags: optionalTagsSchema,
        coverImageUrl: optionalTrimmedString('Cover image URL', 2048),
        clearCoverImage: optionalBooleanFromInput('clearCoverImage'),
        highlightText: optionalTrimmedString('Highlight text', 300),
        status: emptyToUndefined(z.enum(BLOG_STATUSES).optional()),
    })
    .strict();

export const updateBlogSchema = z
    .object({
        title: emptyToUndefined(trimmedString('Blog title', 3, 160).optional()),
        excerpt: emptyToUndefined(trimmedString('Excerpt', 10, 400).optional()),
        content: emptyToUndefined(blogContentSchema.optional()),
        template: emptyToUndefined(z.enum(BLOG_TEMPLATES).optional()),
        category: optionalTrimmedString('Category', 50, 2),
        tags: optionalTagsSchema,
        coverImageUrl: optionalTrimmedString('Cover image URL', 2048),
        clearCoverImage: optionalBooleanFromInput('clearCoverImage'),
        highlightText: optionalTrimmedString('Highlight text', 300),
        status: emptyToUndefined(z.enum(BLOG_STATUSES).optional()),
    })
    .strict();

export const getAdminBlogsQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', 100),
        template: emptyToUndefined(z.enum(BLOG_TEMPLATES).optional()),
        status: emptyToUndefined(z.enum(BLOG_STATUSES).optional()),
    })
    .strict();

export const getPublicBlogsQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', 100),
        template: emptyToUndefined(z.enum(BLOG_TEMPLATES).optional()),
    })
    .strict();

export const blogSlugParamsSchema = z
    .object({
        slug: trimmedString('Blog slug', 1, 200),
    })
    .strict();
