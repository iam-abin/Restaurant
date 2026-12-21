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
import {
    BLOG_CATEGORY_MAX_LENGTH,
    BLOG_CATEGORY_MIN_LENGTH,
    BLOG_CONTENT_MAX_LENGTH,
    BLOG_CONTENT_MIN_LENGTH,
    BLOG_EXCERPT_MAX_LENGTH,
    BLOG_EXCERPT_MIN_LENGTH,
    BLOG_HIGHLIGHT_MAX_LENGTH,
    BLOG_MAX_TAGS,
    BLOG_SLUG_MAX_LENGTH,
    BLOG_SLUG_MIN_LENGTH,
    BLOG_TAG_MAX_LENGTH,
    BLOG_TAG_MIN_LENGTH,
    BLOG_TITLE_MAX_LENGTH,
    BLOG_TITLE_MIN_LENGTH,
    MAX_SEARCH_LENGTH,
    MAX_URL_LENGTH,
} from './validation-limits';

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
    z
        .array(z.string().trim().min(BLOG_TAG_MIN_LENGTH).max(BLOG_TAG_MAX_LENGTH))
        .max(BLOG_MAX_TAGS, `Maximum ${BLOG_MAX_TAGS} tags allowed`)
        .optional(),
);

const blogContentSchema = z
    .string({ error: 'Blog content is required' })
    .trim()
    .min(BLOG_CONTENT_MIN_LENGTH, `Blog content must be at least ${BLOG_CONTENT_MIN_LENGTH} characters long`)
    .max(BLOG_CONTENT_MAX_LENGTH, `Blog content must not exceed ${BLOG_CONTENT_MAX_LENGTH} characters`);

export const createBlogSchema = z
    .object({
        title: trimmedString('Blog title', BLOG_TITLE_MIN_LENGTH, BLOG_TITLE_MAX_LENGTH),
        excerpt: trimmedString('Excerpt', BLOG_EXCERPT_MIN_LENGTH, BLOG_EXCERPT_MAX_LENGTH),
        content: blogContentSchema,
        template: enumSchema(BLOG_TEMPLATES, 'Template is required', 'Invalid blog template'),
        category: optionalTrimmedString('Category', BLOG_CATEGORY_MAX_LENGTH, BLOG_CATEGORY_MIN_LENGTH),
        tags: optionalTagsSchema,
        coverImageUrl: optionalTrimmedString('Cover image URL', MAX_URL_LENGTH),
        clearCoverImage: optionalBooleanFromInput('clearCoverImage'),
        highlightText: optionalTrimmedString('Highlight text', BLOG_HIGHLIGHT_MAX_LENGTH),
        status: emptyToUndefined(z.enum(BLOG_STATUSES).optional()),
    })
    .strict();

export const updateBlogSchema = z
    .object({
        title: emptyToUndefined(
            trimmedString('Blog title', BLOG_TITLE_MIN_LENGTH, BLOG_TITLE_MAX_LENGTH).optional(),
        ),
        excerpt: emptyToUndefined(
            trimmedString('Excerpt', BLOG_EXCERPT_MIN_LENGTH, BLOG_EXCERPT_MAX_LENGTH).optional(),
        ),
        content: emptyToUndefined(blogContentSchema.optional()),
        template: emptyToUndefined(z.enum(BLOG_TEMPLATES).optional()),
        category: optionalTrimmedString('Category', BLOG_CATEGORY_MAX_LENGTH, BLOG_CATEGORY_MIN_LENGTH),
        tags: optionalTagsSchema,
        coverImageUrl: optionalTrimmedString('Cover image URL', MAX_URL_LENGTH),
        clearCoverImage: optionalBooleanFromInput('clearCoverImage'),
        highlightText: optionalTrimmedString('Highlight text', BLOG_HIGHLIGHT_MAX_LENGTH),
        status: emptyToUndefined(z.enum(BLOG_STATUSES).optional()),
    })
    .strict();

export const getAdminBlogsQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        template: emptyToUndefined(z.enum(BLOG_TEMPLATES).optional()),
        status: emptyToUndefined(z.enum(BLOG_STATUSES).optional()),
    })
    .strict();

export const getPublicBlogsQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        template: emptyToUndefined(z.enum(BLOG_TEMPLATES).optional()),
    })
    .strict();

export const blogSlugParamsSchema = z
    .object({
        slug: trimmedString('Blog slug', BLOG_SLUG_MIN_LENGTH, BLOG_SLUG_MAX_LENGTH),
    })
    .strict();
