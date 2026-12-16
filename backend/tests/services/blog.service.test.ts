import 'reflect-metadata';
import { BadRequestError, NotFoundError } from '../../src/errors';
import { BlogService } from '../../src/services/blog.service';
import { sanitizeBlogHtml } from '../../src/services/blog.helper';
import { createBlogSchema, updateBlogSchema } from '../../src/validations';

describe('BlogService & Blog Validations', () => {
    const createMocks = () => {
        const blogRepository = {
            createBlog: jest.fn(),
            findById: jest.fn(),
            findPublishedBySlug: jest.fn(),
            existsBySlug: jest.fn().mockResolvedValue(false),
            updateBlogById: jest.fn(),
            deleteBlogById: jest.fn(),
            findBlogsPaginated: jest.fn(),
        };

        const service = new BlogService(blogRepository as never);
        return { service, blogRepository };
    };

    test('sanitizeBlogHtml strips script tags, inline handlers, and javascript URLs while keeping formatting', () => {
        const dirty =
            '<h2>Story</h2><p onclick="alert(1)">Hello <a href="javascript:alert(2)">link</a></p><script>evil()</script>';
        const clean = sanitizeBlogHtml(dirty);

        expect(clean).not.toContain('<script');
        expect(clean).not.toContain('onclick');
        expect(clean).not.toContain('javascript:');
        expect(clean).toContain('<h2>Story</h2>');
    });

    test('createBlog sanitizes content, generates unique slug, and sets publishedAt when published', async () => {
        const { service, blogRepository } = createMocks();
        blogRepository.existsBySlug.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        blogRepository.createBlog.mockImplementation(async (doc) => ({ _id: 'b-1', ...doc }));

        const created = await service.createBlog(
            {
                title: 'Autumn Chef Special',
                excerpt: 'Discover our new roasted pumpkin menu across all outlets.',
                content: '<h2>Menu</h2><p>Fresh seasonal flavors.</p><script>alert(1)</script>',
                template: 'recipe_spotlight',
                category: 'Kitchen',
                tags: ['seasonal', 'chef', 'seasonal'],
                highlightText: 'Prep: 15 mins',
                status: 'published',
            },
            { userId: 'sa-1', userName: 'HQ Admin' },
        );

        expect(created.slug).toBe('autumn-chef-special-2');
        expect(created.template).toBe('recipe_spotlight');
        expect(created.tags).toEqual(['seasonal', 'chef']);
        expect(created.content).not.toContain('<script');
        expect(created.publishedAt).toBeInstanceOf(Date);
    });

    test('createBlog rejects empty HTML content after stripping tags', async () => {
        const { service } = createMocks();
        await expect(
            service.createBlog(
                {
                    title: 'Empty Post',
                    excerpt: 'Summary for empty post validation test.',
                    content: '<script>bad()</script><p>   </p>',
                    template: 'editorial',
                },
                { userId: 'sa-1', userName: 'HQ Admin' },
            ),
        ).rejects.toThrow(BadRequestError);
    });

    test('updateBlog and deleteBlog handle missing posts with NotFoundError', async () => {
        const { service, blogRepository } = createMocks();
        blogRepository.findById.mockResolvedValueOnce(null);
        await expect(service.updateBlog('missing-id', { title: 'Updated' })).rejects.toThrow(NotFoundError);

        blogRepository.deleteBlogById.mockResolvedValueOnce(null);
        await expect(service.deleteBlog('missing-id')).rejects.toThrow(NotFoundError);
    });

    test('createBlogSchema and updateBlogSchema validate templates and parse multipart JSON/CSV tags', () => {
        const valid = createBlogSchema.safeParse({
            title: 'Grand Opening',
            excerpt: 'We are launching our newest branch this weekend.',
            content: '<h2>Launch</h2><p>Join us for tasting platters.</p>',
            template: 'announcement',
            tags: '["launch","weekend"]',
        });
        expect(valid.success).toBe(true);
        if (valid.success) {
            expect(valid.data.tags).toEqual(['launch', 'weekend']);
        }

        const badTemplate = createBlogSchema.safeParse({
            title: 'Bad Template',
            excerpt: 'Testing invalid template rejection.',
            content: '<p>Valid content length here</p>',
            template: 'unknown_template',
        });
        expect(badTemplate.success).toBe(false);

        expect(updateBlogSchema.safeParse({ status: 'draft', tags: 'news, updates' }).success).toBe(true);
    });
});
