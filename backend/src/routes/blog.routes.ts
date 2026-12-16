import express, { Router } from 'express';
import { container } from 'tsyringe';
import { PERMISSIONS } from '../constants';
import { BlogController } from '../controllers';
import { auth, checkCurrentUser, multerUpload, rateLimiter, validateRequest } from '../middlewares';
import { UserRole } from '../types';
import {
    blogSlugParamsSchema,
    createBlogSchema,
    getAdminBlogsQuerySchema,
    getPublicBlogsQuerySchema,
    mongoIdParamsSchema,
    updateBlogSchema,
} from '../validations';

const blogController = container.resolve(BlogController);
const router: Router = express.Router();

// Public published blog reading endpoints
router.get(
    '/',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ query: getPublicBlogsQuerySchema }),
    blogController.getPublishedBlogs,
);

router.get(
    '/post/:slug',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ params: blogSlugParamsSchema }),
    blogController.getPublishedBlogBySlug,
);

// SuperAdmin-only Blog CMS endpoints
router.get(
    '/admin',
    checkCurrentUser,
    auth(PERMISSIONS.BLOG_READ, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: getAdminBlogsQuerySchema }),
    blogController.getAdminBlogs,
);

router.get(
    '/admin/:blogId',
    checkCurrentUser,
    auth(PERMISSIONS.BLOG_READ, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ params: mongoIdParamsSchema('blogId') }),
    blogController.getAdminBlogById,
);

router.post(
    '/admin',
    checkCurrentUser,
    auth(PERMISSIONS.BLOG_CREATE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    multerUpload.single('image'),
    validateRequest({ body: createBlogSchema }),
    blogController.createBlog,
);

router.patch(
    '/admin/:blogId',
    checkCurrentUser,
    auth(PERMISSIONS.BLOG_UPDATE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 40 }),
    multerUpload.single('image'),
    validateRequest({ params: mongoIdParamsSchema('blogId'), body: updateBlogSchema }),
    blogController.updateBlog,
);

router.delete(
    '/admin/:blogId',
    checkCurrentUser,
    auth(PERMISSIONS.BLOG_DELETE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ params: mongoIdParamsSchema('blogId') }),
    blogController.deleteBlog,
);

export { router as blogRoutes };
