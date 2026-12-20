import { autoInjectable } from 'tsyringe';
import { BlogStatus, BlogTemplate, IBlogCreateInput, IBlogsPaginatedData, IBlogUpdateInput } from '../types';
import { IBlogDocument } from '../database/models';
import { BlogRepository } from '../database/repositories';
import { BadRequestError, NotFoundError } from '../errors';
import { getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import { S3Helper } from '../helpers/s3.helper';
import {
    calculateReadingTimeMinutes,
    sanitizeBlogHtml,
    slugifyTitle,
    stripHtmlToPlainText,
} from '../helpers/blog.helper';
import { FeatureSettingsService } from './feature-settings.service';

@autoInjectable()
export class BlogService {
    constructor(
        private readonly blogRepository: BlogRepository,
        private readonly featureSettingsService?: FeatureSettingsService,
        private readonly s3Helper: S3Helper = new S3Helper(),
    ) {}

    private generateUniqueSlug = async (title: string, excludeBlogId?: string): Promise<string> => {
        const baseSlug = slugifyTitle(title);
        let candidate = baseSlug;
        let suffix = 2;

        while (await this.blogRepository.existsBySlug(candidate, excludeBlogId)) {
            candidate = `${baseSlug}-${suffix}`;
            suffix += 1;
        }
        return candidate;
    };

    private normalizeTags = (tags?: string[]): string[] => {
        if (!Array.isArray(tags)) return [];
        const unique = new Set<string>();
        for (const tag of tags) {
            const trimmed = tag.trim();
            if (trimmed) unique.add(trimmed);
        }
        return Array.from(unique).slice(0, 10);
    };

    public createBlog = async (
        dto: IBlogCreateInput,
        author: { userId: string; userName: string },
        file?: Express.Multer.File,
    ): Promise<IBlogDocument> => {
        const sanitizedContent = sanitizeBlogHtml(dto.content);
        if (!stripHtmlToPlainText(sanitizedContent)) {
            throw new BadRequestError('Blog content cannot be empty');
        }

        const coverImageUrl = file
            ? await this.s3Helper.uploadMulterFile(file, 'blogs')
            : dto.coverImageUrl?.trim();
        const slug = await this.generateUniqueSlug(dto.title);
        const status: BlogStatus = dto.status ?? 'draft';

        return await this.blogRepository.createBlog({
            title: dto.title.trim(),
            slug,
            excerpt: dto.excerpt.trim(),
            content: sanitizedContent,
            template: dto.template,
            category: dto.category?.trim() || 'Stories',
            tags: this.normalizeTags(dto.tags),
            ...(coverImageUrl ? { coverImageUrl } : {}),
            ...(dto.highlightText?.trim() ? { highlightText: dto.highlightText.trim() } : {}),
            status,
            readingTimeMinutes: calculateReadingTimeMinutes(sanitizedContent),
            publishedAt: status === 'published' ? new Date() : null,
            authorId: author.userId,
            authorName: author.userName || 'Super Admin',
        });
    };

    public updateBlog = async (
        blogId: string,
        dto: IBlogUpdateInput,
        file?: Express.Multer.File,
    ): Promise<IBlogDocument> => {
        const existing = await this.blogRepository.findById(blogId);
        if (!existing) throw new NotFoundError('Blog post not found');

        let coverImageUrl: string | undefined;
        if (dto.clearCoverImage) {
            coverImageUrl = '';
        } else if (file) {
            coverImageUrl = await this.s3Helper.uploadMulterFile(file, 'blogs');
        } else if (dto.coverImageUrl !== undefined) {
            coverImageUrl = dto.coverImageUrl.trim();
        }

        let sanitizedContent: string | undefined;
        let readingTimeMinutes: number | undefined;
        if (dto.content !== undefined) {
            sanitizedContent = sanitizeBlogHtml(dto.content);
            if (!stripHtmlToPlainText(sanitizedContent)) {
                throw new BadRequestError('Blog content cannot be empty');
            }
            readingTimeMinutes = calculateReadingTimeMinutes(sanitizedContent);
        }

        let nextSlug: string | undefined;
        if (dto.title !== undefined && dto.title.trim() !== existing.title) {
            nextSlug = await this.generateUniqueSlug(dto.title, blogId);
        }

        let publishedAtUpdate: Date | null | undefined;
        if (dto.status === 'published' && existing.status !== 'published') {
            publishedAtUpdate = new Date();
        } else if (dto.status === 'draft') {
            publishedAtUpdate = null;
        }

        const updated = await this.blogRepository.updateBlogById(blogId, {
            ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
            ...(nextSlug ? { slug: nextSlug } : {}),
            ...(dto.excerpt !== undefined ? { excerpt: dto.excerpt.trim() } : {}),
            ...(sanitizedContent !== undefined ? { content: sanitizedContent, readingTimeMinutes } : {}),
            ...(dto.template !== undefined ? { template: dto.template } : {}),
            ...(dto.category !== undefined ? { category: dto.category.trim() || 'Stories' } : {}),
            ...(dto.tags !== undefined ? { tags: this.normalizeTags(dto.tags) } : {}),
            ...(coverImageUrl !== undefined ? { coverImageUrl } : {}),
            ...(dto.highlightText !== undefined ? { highlightText: dto.highlightText.trim() } : {}),
            ...(dto.status !== undefined ? { status: dto.status } : {}),
            ...(publishedAtUpdate !== undefined ? { publishedAt: publishedAtUpdate } : {}),
        });

        if (!updated) throw new NotFoundError('Blog post not found');
        if (coverImageUrl !== undefined) {
            await this.s3Helper.deleteIfReplaced(existing.coverImageUrl, coverImageUrl);
        }
        return updated;
    };

    public deleteBlog = async (blogId: string): Promise<{ deleted: boolean }> => {
        const existing = await this.blogRepository.findById(blogId);
        if (!existing) throw new NotFoundError('Blog post not found');
        const deleted = await this.blogRepository.deleteBlogById(blogId);
        if (!deleted) throw new NotFoundError('Blog post not found');
        await this.s3Helper.deleteByUrlOrKey(existing.coverImageUrl);
        return { deleted: true };
    };

    public getAdminBlogs = async (options: {
        page: number;
        limit: number;
        search?: string;
        template?: BlogTemplate;
        status?: BlogStatus;
    }): Promise<IBlogsPaginatedData<IBlogDocument>> => {
        const skip = getPaginationSkipValue(options.page, options.limit);
        const { blogs, totalCount, counts } = await this.blogRepository.findBlogsPaginated({
            search: options.search,
            template: options.template,
            status: options.status,
            skip,
            limit: options.limit,
        });

        return {
            blogs,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, options.limit),
            totalCount,
            page: options.page,
            limit: options.limit,
            counts,
        };
    };

    public getAdminBlogById = async (blogId: string): Promise<IBlogDocument> => {
        const blog = await this.blogRepository.findById(blogId);
        if (!blog) throw new NotFoundError('Blog post not found');
        return blog;
    };

    public getPublishedBlogs = async (options: {
        page: number;
        limit: number;
        search?: string;
        template?: BlogTemplate;
    }): Promise<IBlogsPaginatedData<IBlogDocument>> => {
        if (this.featureSettingsService) {
            const features = await this.featureSettingsService.getPlatformFeatures();
            if (!features.blogsEnabled) {
                throw new BadRequestError('Public blogs feature is currently disabled');
            }
        }
        const skip = getPaginationSkipValue(options.page, options.limit);
        const { blogs, totalCount } = await this.blogRepository.findBlogsPaginated({
            search: options.search,
            template: options.template,
            onlyPublished: true,
            skip,
            limit: options.limit,
        });

        return {
            blogs,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, options.limit),
            totalCount,
            page: options.page,
            limit: options.limit,
        };
    };

    public getPublishedBlogBySlug = async (slug: string): Promise<IBlogDocument> => {
        if (this.featureSettingsService) {
            const features = await this.featureSettingsService.getPlatformFeatures();
            if (!features.blogsEnabled) {
                throw new BadRequestError('Public blogs feature is currently disabled');
            }
        }
        const blog = await this.blogRepository.findPublishedBySlug(slug);
        if (!blog) throw new NotFoundError('Blog post not found');
        return blog;
    };
}
