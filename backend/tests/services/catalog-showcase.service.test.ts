import 'reflect-metadata';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { CatalogShowcaseService } from '../../src/services/catalog-showcase.service';
import { BranchMenuOverrideModel, MenuModel, RestaurantModel } from '../../src/database/models';

jest.mock('../../src/database/models', () => ({
    MenuModel: {
        countDocuments: jest.fn(),
        find: jest.fn(),
    },
    RestaurantModel: {
        find: jest.fn(),
    },
    BranchMenuOverrideModel: {
        find: jest.fn(),
    },
}));

const mockChain = <T>(result: T) => {
    const chain = {
        select: jest.fn().mockReturnThis(),
        populate: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(result),
    };
    return chain;
};

describe('CatalogShowcaseService', () => {
    test('getPublicCatalogShowcase computes branch availability per product excluding closed overrides', async () => {
        const menuRepository = {
            findGlobalProductsPaginated: jest.fn().mockResolvedValue({
                products: [
                    {
                        _id: { toString: () => 'prod-1' },
                        name: 'Margherita',
                        description: 'Classic',
                        price: 200,
                        salePrice: 180,
                        imageUrl: 'https://cdn/pizza.png',
                        featured: true,
                        cuisineId: { name: 'Italian' },
                        categoryId: { _id: { toString: () => 'cat-1' }, name: 'Pizza' },
                        subCategoryId: null,
                    },
                ],
                totalCount: 1,
            }),
        };
        const categoryRepository = {
            findActiveTree: jest.fn().mockResolvedValue([{ _id: 'cat-1', name: 'Pizza', subcategories: [] }]),
        };

        (RestaurantModel.find as jest.Mock).mockReturnValue(
            mockChain([
                {
                    _id: { toString: () => 'b1' },
                    name: 'Branch One',
                    deliveryTime: 25,
                    imageUrl: 'https://cdn/b1.png',
                    addressId: { city: 'Bengaluru', country: 'India' },
                },
                {
                    _id: { toString: () => 'b2' },
                    name: 'Branch Two',
                    deliveryTime: 30,
                    imageUrl: 'https://cdn/b2.png',
                    addressId: { city: 'Pune', country: 'India' },
                },
            ]),
        );
        (BranchMenuOverrideModel.find as jest.Mock).mockReturnValue({
            lean: jest
                .fn()
                .mockResolvedValue([
                    { menuItemId: { toString: () => 'prod-1' }, restaurantId: { toString: () => 'b2' } },
                ]),
        });
        (MenuModel.countDocuments as jest.Mock).mockResolvedValue(1);

        const service = new CatalogShowcaseService(menuRepository as never, categoryRepository as never);
        const result = await service.getPublicCatalogShowcase({ page: 1, limit: 10 });

        expect(result.totalBranchesCount).toBe(2);
        expect(result.products).toHaveLength(1);
        expect(result.products[0].availableBranchesCount).toBe(1);
        expect(result.products[0].availableBranches[0]._id).toBe('b1');
        expect(result.categories).toHaveLength(1);
    });

    test('caches non-search catalog browse pages and skips cache when search query is present', async () => {
        const cachedPayload = { products: [], categories: [], branches: [], totalBranchesCount: 0 };
        const getSpy = jest.spyOn(cacheHelper, 'getCachedJson').mockResolvedValueOnce(cachedPayload);
        const setSpy = jest.spyOn(cacheHelper, 'setCachedJson').mockResolvedValue(undefined);

        const menuRepository = {
            findGlobalProductsPaginated: jest.fn().mockResolvedValue({ products: [], totalCount: 0 }),
        };
        const categoryRepository = { findActiveTree: jest.fn().mockResolvedValue([]) };
        (RestaurantModel.find as jest.Mock).mockReturnValue(mockChain([]));
        (BranchMenuOverrideModel.find as jest.Mock).mockReturnValue({
            lean: jest.fn().mockResolvedValue([]),
        });

        const service = new CatalogShowcaseService(menuRepository as never, categoryRepository as never);
        const hit = await service.getPublicCatalogShowcase({ page: 1, limit: 10 });
        expect(hit).toEqual(cachedPayload);
        expect(menuRepository.findGlobalProductsPaginated).not.toHaveBeenCalled();

        await service.getPublicCatalogShowcase({ page: 1, limit: 10, search: 'pizza' });
        expect(getSpy).toHaveBeenCalledTimes(1);
        expect(setSpy).not.toHaveBeenCalled();

        getSpy.mockRestore();
        setSpy.mockRestore();
    });
});
