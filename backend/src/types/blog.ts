export const BLOG_TEMPLATES = ['editorial', 'recipe_spotlight', 'announcement', 'minimal_digest'] as const;

export type BlogTemplate = (typeof BLOG_TEMPLATES)[number];

export const BLOG_STATUSES = ['draft', 'published'] as const;

export type BlogStatus = (typeof BLOG_STATUSES)[number];

export interface IBlog {
    title: string;
    slug: string;
    excerpt: string;
    content: string;
    template: BlogTemplate;
    category: string;
    tags: string[];
    coverImageUrl?: string;
    highlightText?: string;
    status: BlogStatus;
    readingTimeMinutes: number;
    publishedAt?: Date | null;
    authorId: string;
    authorName: string;
}

export interface IBlogCreateInput {
    title: string;
    excerpt: string;
    content: string;
    template: BlogTemplate;
    category?: string;
    tags?: string[];
    coverImageUrl?: string;
    highlightText?: string;
    status?: BlogStatus;
}

export interface IBlogUpdateInput {
    title?: string;
    excerpt?: string;
    content?: string;
    template?: BlogTemplate;
    category?: string;
    tags?: string[];
    coverImageUrl?: string;
    clearCoverImage?: boolean;
    highlightText?: string;
    status?: BlogStatus;
}

export interface IBlogsPaginatedData<T = unknown> {
    blogs: T[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
    counts?: {
        total: number;
        published: number;
        draft: number;
    };
}
