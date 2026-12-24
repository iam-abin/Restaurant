import 'reflect-metadata';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { CategoryService } from '../../src/services/category.service';
import { BadRequestError, NotFoundError } from '../../src/errors';

describe('CategoryService', () => {
    const createMocks = () => {
        const categoryRepository = {
            findActiveTree: jest.fn(),
            findCategoriesPaginated: jest.fn(),
            findById: jest.fn(),
            findBySlugAndParent: jest.fn(),
            createCategory: jest.fn(),
            updateCategory: jest.fn(),
        };
        const service = new CategoryService(categoryRepository as never);
        return { service, categoryRepository };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('createCategory slugifies name, enforces unique sibling slugs, and validates parent depth', async () => {
        const { service, categoryRepository } = createMocks();
        categoryRepository.findBySlugAndParent.mockResolvedValueOnce(null);
        categoryRepository.createCategory.mockResolvedValueOnce({
            _id: 'cat-1',
            name: 'Wood-Fired Pizza!',
            slug: 'wood-fired-pizza',
        });

        const created = await service.createCategory({ name: 'Wood-Fired Pizza!' });
        expect(categoryRepository.createCategory).toHaveBeenCalledWith(
            expect.objectContaining({ slug: 'wood-fired-pizza', parentId: null, isActive: true }),
        );
        expect(created.slug).toBe('wood-fired-pizza');

        categoryRepository.findById.mockResolvedValueOnce({ _id: 'sub-1', parentId: 'root-1' });
        await expect(service.createCategory({ name: 'Nested', parentId: 'sub-1' })).rejects.toThrow(
            /top-level categories/i,
        );
    });

    test('updateCategory prevents self-parenting and duplicate slugs', async () => {
        const { service, categoryRepository } = createMocks();
        categoryRepository.findById.mockResolvedValue({
            _id: 'cat-1',
            name: 'Mains',
            parentId: null,
        });

        await expect(service.updateCategory('cat-1', { parentId: 'cat-1' })).rejects.toThrow(BadRequestError);

        categoryRepository.findBySlugAndParent.mockResolvedValueOnce({ _id: 'cat-2' });
        await expect(service.updateCategory('cat-1', { name: 'Pizzas' })).rejects.toThrow(/already exists/i);
    });

    test('toggleCategoryStatus flips active state and handles missing categories', async () => {
        const { service, categoryRepository } = createMocks();
        categoryRepository.findById.mockResolvedValueOnce(null);
        await expect(service.toggleCategoryStatus('missing')).rejects.toThrow(NotFoundError);

        categoryRepository.findById.mockResolvedValueOnce({ _id: 'cat-1', isActive: true });
        categoryRepository.updateCategory.mockResolvedValueOnce({ _id: 'cat-1', isActive: false });
        const toggled = await service.toggleCategoryStatus('cat-1');
        expect(categoryRepository.updateCategory).toHaveBeenCalledWith('cat-1', { isActive: false });
        expect(toggled.isActive).toBe(false);
    });

    test('caches getCategoryTree in Redis and invalidates on category mutations', async () => {
        const cachedTree = [{ _id: 'cat-1', name: 'Pizza', slug: 'pizza', subcategories: [] }];
        const getOrSetSpy = jest.spyOn(cacheHelper, 'getOrSetCachedJson').mockResolvedValueOnce(cachedTree);
        const invalidateSpy = jest.spyOn(cacheHelper, 'invalidateCategoryCache').mockResolvedValue(undefined);

        const { service, categoryRepository } = createMocks();
        await expect(service.getCategoryTree()).resolves.toEqual(cachedTree);
        expect(categoryRepository.findActiveTree).not.toHaveBeenCalled();

        getOrSetSpy.mockImplementationOnce(
            async (_k: string, _ttl: number, fetcher: () => Promise<unknown>) => fetcher(),
        );
        categoryRepository.findActiveTree.mockResolvedValueOnce([]);
        await service.getCategoryTree();
        expect(getOrSetSpy).toHaveBeenCalledWith('cache:categories:tree', 1800, expect.any(Function));

        categoryRepository.findBySlugAndParent.mockResolvedValueOnce(null);
        categoryRepository.createCategory.mockResolvedValueOnce({
            _id: 'cat-2',
            name: 'Sides',
            slug: 'sides',
        });
        await service.createCategory({ name: 'Sides' });
        expect(invalidateSpy).toHaveBeenCalledTimes(1);

        getOrSetSpy.mockRestore();
        invalidateSpy.mockRestore();
    });
});
