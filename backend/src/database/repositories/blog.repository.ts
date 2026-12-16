import mongoose from 'mongoose';
import { singleton } from 'tsyringe';
import { BlogStatus, BlogTemplate, IBlog } from '../../types';
import { BlogModel, IBlogDocument } from '../models';

@singleton()
export class BlogRepository {
    createBlog = async (blogData: IBlog): Promise<IBlogDocument> => {
        const created = await BlogModel.create(blogData);
        return created.toJSON() as unknown as IBlogDocument;
    };

    findById = async (blogId: string): Promise<IBlogDocument | null> => {
        if (!mongoose.Types.ObjectId.isValid(blogId)) return null;
        return await BlogModel.findById(blogId).select('-__v').lean<IBlogDocument | null>();
    };

    findPublishedBySlug = async (slug: string): Promise<IBlogDocument | null> => {
        return await BlogModel.findOne({ slug: slug.toLowerCase(), status: 'published' })
            .select('-__v')
            .lean<IBlogDocument | null>();
    };

    existsBySlug = async (slug: string, excludeBlogId?: string): Promise<boolean> => {
        const filter: Record<string, unknown> = { slug: slug.toLowerCase() };
        if (excludeBlogId && mongoose.Types.ObjectId.isValid(excludeBlogId)) {
            filter._id = { $ne: excludeBlogId };
        }
        return Boolean(await BlogModel.exists(filter));
    };

    updateBlogById = async (blogId: string, updateData: Partial<IBlog>): Promise<IBlogDocument | null> => {
        if (!mongoose.Types.ObjectId.isValid(blogId)) return null;
        return await BlogModel.findByIdAndUpdate(blogId, { $set: updateData }, { new: true })
            .select('-__v')
            .lean<IBlogDocument | null>();
    };

    deleteBlogById = async (blogId: string): Promise<IBlogDocument | null> => {
        if (!mongoose.Types.ObjectId.isValid(blogId)) return null;
        return await BlogModel.findByIdAndDelete(blogId).lean<IBlogDocument | null>();
    };

    findBlogsPaginated = async (options: {
        search?: string;
        template?: BlogTemplate;
        status?: BlogStatus;
        onlyPublished?: boolean;
        skip: number;
        limit: number;
    }): Promise<{
        blogs: IBlogDocument[];
        totalCount: number;
        counts: { total: number; published: number; draft: number };
    }> => {
        const filter: Record<string, unknown> = {};

        if (options.onlyPublished) {
            filter.status = 'published';
        } else if (options.status) {
            filter.status = options.status;
        }

        if (options.template) {
            filter.template = options.template;
        }

        if (options.search && options.search.trim()) {
            const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            filter.$or = [{ title: regex }, { excerpt: regex }, { category: regex }, { tags: regex }];
        }

        const [blogs, totalCount, totalAll, publishedAll, draftAll] = await Promise.all([
            BlogModel.find(filter)
                .select('-__v')
                .sort({ publishedAt: -1, createdAt: -1 })
                .skip(options.skip)
                .limit(options.limit)
                .lean<IBlogDocument[]>(),
            BlogModel.countDocuments(filter),
            BlogModel.countDocuments(),
            BlogModel.countDocuments({ status: 'published' }),
            BlogModel.countDocuments({ status: 'draft' }),
        ]);

        return {
            blogs,
            totalCount,
            counts: {
                total: totalAll,
                published: publishedAll,
                draft: draftAll,
            },
        };
    };
}
