export const BLOG_TEMPLATES = ['editorial', 'recipe_spotlight', 'announcement', 'minimal_digest'] as const;

export type BlogTemplate = (typeof BLOG_TEMPLATES)[number];

export const BLOG_STATUSES = ['draft', 'published'] as const;

export type BlogStatus = (typeof BLOG_STATUSES)[number];

export interface IBlogPost {
    _id: string;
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
    publishedAt?: string | null;
    authorId: string;
    authorName: string;
    createdAt: string;
    updatedAt: string;
}

export interface IAdminBlogsPaginatedResponse {
    blogs: IBlogPost[];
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

export interface IPublicBlogsPaginatedResponse {
    blogs: IBlogPost[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
}
