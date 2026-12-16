import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { DEFAULT_LIMIT_VALUE, DEFAULT_PAGE_VALUE, HTTP_STATUS_CODE } from '../constants';
import { BlogService } from '../services';
import { BlogStatus, BlogTemplate, IBlogCreateInput, IBlogUpdateInput, IJwtPayload } from '../types';
import { createSuccessResponse } from '../utils';

@autoInjectable()
export class BlogController {
    constructor(private readonly blogService: BlogService) {}

    public createBlog = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const created = await this.blogService.createBlog(
            req.body as IBlogCreateInput,
            {
                userId: actor.userId,
                userName: actor.userName || actor.userEmail || 'Super Admin',
            },
            req.file,
        );
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse('Blog post created successfully', created),
        );
    };

    public updateBlog = async (req: Request, res: Response): Promise<void> => {
        const { blogId } = req.params as { blogId: string };
        const updated = await this.blogService.updateBlog(blogId, req.body as IBlogUpdateInput, req.file);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Blog post updated successfully', updated),
        );
    };

    public deleteBlog = async (req: Request, res: Response): Promise<void> => {
        const { blogId } = req.params as { blogId: string };
        const result = await this.blogService.deleteBlog(blogId);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Blog post deleted successfully', result));
    };

    public getAdminBlogs = async (req: Request, res: Response): Promise<void> => {
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const template =
            typeof req.query.template === 'string' ? (req.query.template as BlogTemplate) : undefined;
        const status = typeof req.query.status === 'string' ? (req.query.status as BlogStatus) : undefined;

        const data = await this.blogService.getAdminBlogs({
            page,
            limit,
            search,
            template,
            status,
        });
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Blog posts fetched successfully', data));
    };

    public getAdminBlogById = async (req: Request, res: Response): Promise<void> => {
        const { blogId } = req.params as { blogId: string };
        const blog = await this.blogService.getAdminBlogById(blogId);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Blog post fetched successfully', blog));
    };

    public getPublishedBlogs = async (req: Request, res: Response): Promise<void> => {
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const template =
            typeof req.query.template === 'string' ? (req.query.template as BlogTemplate) : undefined;

        const data = await this.blogService.getPublishedBlogs({
            page,
            limit,
            search,
            template,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Published blog posts fetched successfully', data),
        );
    };

    public getPublishedBlogBySlug = async (req: Request, res: Response): Promise<void> => {
        const { slug } = req.params as { slug: string };
        const blog = await this.blogService.getPublishedBlogBySlug(slug);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Blog post fetched successfully', blog));
    };
}
