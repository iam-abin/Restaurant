import 'reflect-metadata';
import { BadRequestError, ForbiddenError } from '../../src/errors';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { MenuModel } from '../../src/database/models';
import { LandingShowcaseService } from '../../src/services/landing-showcase.service';
import { UserRole } from '../../src/types';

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

describe('LandingShowcaseService', () => {
    const createService = () => {
        const platformSettingsRepository = {
            getSettings: jest.fn().mockResolvedValue(null),
            upsertLandingShowcase: jest.fn(),
        };
        const s3Helper = {
            uploadMulterFile: jest.fn().mockResolvedValue('https://cdn.example.com/new-banner.jpg'),
            deleteByUrlOrKey: jest.fn().mockResolvedValue(true),
        };
        const service = new LandingShowcaseService(platformSettingsRepository as never, s3Helper as never);
        return { service, platformSettingsRepository, s3Helper };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('getLandingShowcase returns empty lists cleanly when unconfigured', async () => {
        const { service, platformSettingsRepository } = createService();
        platformSettingsRepository.getSettings.mockResolvedValue(null);

        const result = await service.getLandingShowcase();
        expect(result).toEqual({
            bannerImages: [],
            spotlightProductIds: [],
            spotlightProducts: [],
        });
    });

    test('updateLandingShowcase enforces SUPER_ADMIN, max 4 banners, and max 3 spotlight dishes', async () => {
        const { service, platformSettingsRepository } = createService();

        await expect(
            service.updateLandingShowcase({ bannerSlots: [], spotlightProductIds: [] }, [], {
                userId: 'admin-1',
                role: UserRole.ADMIN,
            }),
        ).rejects.toThrow(ForbiddenError);

        await expect(
            service.updateLandingShowcase(
                {
                    bannerSlots: Array.from({ length: 5 }, (_, idx) => ({
                        kind: 'existing' as const,
                        url: `https://cdn.example.com/${idx}.jpg`,
                    })),
                    spotlightProductIds: [],
                },
                [],
                { userId: 'sa-1', role: UserRole.SUPER_ADMIN },
            ),
        ).rejects.toThrow(BadRequestError);

        await expect(
            service.updateLandingShowcase(
                {
                    bannerSlots: [],
                    spotlightProductIds: [
                        '507f1f77bcf86cd799439001',
                        '507f1f77bcf86cd799439002',
                        '507f1f77bcf86cd799439003',
                        '507f1f77bcf86cd799439004',
                    ],
                },
                [],
                { userId: 'sa-1', role: UserRole.SUPER_ADMIN },
            ),
        ).rejects.toThrow(BadRequestError);

        expect(platformSettingsRepository.upsertLandingShowcase).not.toHaveBeenCalled();
    });

    test('updateLandingShowcase uploads new files, preserves slot order, deletes removed banners, and saves spotlight dishes', async () => {
        const { service, platformSettingsRepository, s3Helper } = createService();
        const dishId = '507f1f77bcf86cd799439011';

        (MenuModel.countDocuments as jest.Mock).mockResolvedValue(1);
        platformSettingsRepository.getSettings.mockResolvedValueOnce({
            landingShowcase: {
                bannerImages: [
                    'https://cdn.example.com/old-existing.jpg',
                    'https://cdn.example.com/removed-banner.jpg',
                ],
                spotlightProductIds: [],
            },
        });
        platformSettingsRepository.upsertLandingShowcase.mockResolvedValue({});

        const menuChain = {
            populate: jest.fn().mockReturnThis(),
            lean: jest.fn().mockResolvedValue([
                {
                    _id: { toString: () => dishId },
                    name: 'Paneer Supreme',
                    description: 'Rich pizza',
                    price: 300,
                    salePrice: 250,
                    imageUrl: 'https://cdn.example.com/dish.jpg',
                    featured: true,
                    cuisineId: { name: 'Italian' },
                    categoryId: { _id: { toString: () => 'cat-1' }, name: 'pizza' },
                    subCategoryId: null,
                },
            ]),
        };
        const restChain = {
            select: jest.fn().mockReturnThis(),
            populate: jest.fn().mockReturnThis(),
            sort: jest.fn().mockReturnThis(),
            lean: jest.fn().mockResolvedValue([]),
        };
        (MenuModel.find as jest.Mock).mockReturnValue(menuChain);
        const { RestaurantModel, BranchMenuOverrideModel } = jest.requireMock(
            '../../src/database/models',
        ) as { RestaurantModel: { find: jest.Mock }; BranchMenuOverrideModel: { find: jest.Mock } };
        RestaurantModel.find.mockReturnValue(restChain);
        BranchMenuOverrideModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });

        const mockFile = { originalname: 'banner.png', buffer: Buffer.from('img') } as Express.Multer.File;
        const result = await service.updateLandingShowcase(
            {
                bannerSlots: [
                    { kind: 'existing', url: 'https://cdn.example.com/existing-1.jpg' },
                    { kind: 'new', fileIndex: 0 },
                ],
                spotlightProductIds: [dishId],
            },
            [mockFile],
            { userId: 'sa-1', role: UserRole.SUPER_ADMIN },
        );

        expect(platformSettingsRepository.upsertLandingShowcase).toHaveBeenCalledWith(
            ['https://cdn.example.com/existing-1.jpg', 'https://cdn.example.com/new-banner.jpg'],
            [dishId],
            'sa-1',
        );
        expect(result.bannerImages).toEqual([
            'https://cdn.example.com/existing-1.jpg',
            'https://cdn.example.com/new-banner.jpg',
        ]);
        expect(s3Helper.deleteByUrlOrKey).toHaveBeenCalledWith('https://cdn.example.com/removed-banner.jpg');
        expect(result.spotlightProductIds).toEqual([dishId]);
        expect(result.spotlightProducts).toHaveLength(1);
    });

    test('uses Redis cache for getLandingShowcase and invalidates on updateLandingShowcase', async () => {
        const cachedShowcase = {
            bannerImages: ['https://cdn.example.com/cached.jpg'],
            spotlightProductIds: [],
            spotlightProducts: [],
        };
        const getOrSetSpy = jest
            .spyOn(cacheHelper, 'getOrSetCachedJson')
            .mockResolvedValueOnce(cachedShowcase);
        const delSpy = jest.spyOn(cacheHelper, 'deleteCacheKeys').mockResolvedValue(undefined);

        const { service, platformSettingsRepository } = createService();
        const hit = await service.getLandingShowcase();
        expect(hit).toEqual(cachedShowcase);
        expect(platformSettingsRepository.getSettings).not.toHaveBeenCalled();

        getOrSetSpy.mockImplementationOnce(
            async (_k: string, _ttl: number, fetcher: () => Promise<unknown>) => fetcher(),
        );
        platformSettingsRepository.getSettings.mockResolvedValueOnce(null);
        await service.getLandingShowcase();
        expect(getOrSetSpy).toHaveBeenCalledWith('cache:landing:showcase', 900, expect.any(Function));

        platformSettingsRepository.getSettings.mockResolvedValueOnce({ landingShowcase: {} });
        platformSettingsRepository.upsertLandingShowcase.mockResolvedValueOnce({});
        await service.updateLandingShowcase({ bannerSlots: [], spotlightProductIds: [] }, [], {
            userId: 'sa-1',
            role: UserRole.SUPER_ADMIN,
        });
        expect(delSpy).toHaveBeenCalledWith('cache:landing:showcase');

        getOrSetSpy.mockRestore();
        delSpy.mockRestore();
    });
});
