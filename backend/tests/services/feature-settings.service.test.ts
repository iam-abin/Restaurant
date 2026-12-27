import 'reflect-metadata';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { FeatureSettingsService } from '../../src/services/feature-settings.service';
import { ForbiddenError, NotFoundError } from '../../src/errors';
import { DEFAULT_PLATFORM_FEATURES } from '../../src/constants';
import { UserRole } from '../../src/types';

describe('FeatureSettingsService', () => {
    const createMocks = () => {
        const platformSettingsRepository = {
            getSettings: jest.fn(),
            upsertSettings: jest.fn(),
            updateBranchFeatureSettings: jest.fn(),
        };
        const restaurantRepository = {
            findRestaurantById: jest.fn(),
            findRestaurantForCompanyUser: jest.fn(),
        };
        const service = new FeatureSettingsService(
            platformSettingsRepository as never,
            restaurantRepository as never,
        );
        return { service, platformSettingsRepository, restaurantRepository };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('getPlatformFeatures returns defaults when no settings doc exists', async () => {
        const { service, platformSettingsRepository } = createMocks();
        platformSettingsRepository.getSettings.mockResolvedValue(null);

        const features = await service.getPlatformFeatures();
        expect(features).toEqual(DEFAULT_PLATFORM_FEATURES);
    });

    test('updatePlatformFeatures enforces superAdmin-only access', async () => {
        const { service, platformSettingsRepository } = createMocks();

        await expect(
            service.updatePlatformFeatures(DEFAULT_PLATFORM_FEATURES, {
                userId: 'admin-1',
                role: UserRole.ADMIN,
            }),
        ).rejects.toThrow(ForbiddenError);

        const next = { ...DEFAULT_PLATFORM_FEATURES, blogsEnabled: false };
        platformSettingsRepository.upsertSettings.mockResolvedValue({ features: next });
        const saved = await service.updatePlatformFeatures(next, {
            userId: 'sa-1',
            role: UserRole.SUPER_ADMIN,
        });
        expect(saved.blogsEnabled).toBe(false);
    });

    test('getEffectiveBranchFeaturesForCustomer combines global restrictions with branch overrides', async () => {
        const { service, platformSettingsRepository, restaurantRepository } = createMocks();
        platformSettingsRepository.getSettings.mockResolvedValue({
            features: {
                ...DEFAULT_PLATFORM_FEATURES,
                paymentMethods: { stripe: true, cod: false },
            },
        });
        restaurantRepository.findRestaurantById.mockResolvedValue({
            _id: 'rest-1',
            name: 'Central Branch',
            usesDefaultFeatures: false,
            featureSettings: {
                checkoutEnabled: true,
                cartEnabled: false,
                paymentMethods: { stripe: true, cod: true },
                ratingsEnabled: true,
            },
        });

        const result = await service.getEffectiveBranchFeaturesForCustomer('rest-1');
        expect(result.effectiveFeatures).toEqual({
            checkoutEnabled: true,
            cartEnabled: false,
            paymentMethods: { stripe: true, cod: false },
            ratingsEnabled: true,
        });
    });

    test('branchAdmin can only modify assigned branch and cannot reset/update other branches', async () => {
        const { service, platformSettingsRepository, restaurantRepository } = createMocks();
        platformSettingsRepository.getSettings.mockResolvedValue(null);
        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'rest-2', name: 'Other' });
        restaurantRepository.findRestaurantForCompanyUser.mockResolvedValue({ _id: 'rest-1' });

        await expect(
            service.getBranchFeatureSettings('rest-2', {
                userId: 'ba-1',
                role: UserRole.BRANCH_ADMIN,
            }),
        ).rejects.toThrow(ForbiddenError);

        restaurantRepository.findRestaurantById.mockResolvedValueOnce(null);
        await expect(
            service.resetBranchFeatureSettingsToDefault('missing', {
                userId: 'sa-1',
                role: UserRole.SUPER_ADMIN,
            }),
        ).rejects.toThrow(NotFoundError);
    });

    test('resetBranchFeatureSettingsToDefault restores global branch defaults with usesDefaultFeatures=true', async () => {
        const { service, platformSettingsRepository, restaurantRepository } = createMocks();
        platformSettingsRepository.getSettings.mockResolvedValue({
            features: { ...DEFAULT_PLATFORM_FEATURES, checkoutEnabled: false },
        });
        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'rest-1', name: 'Branch 1' });
        platformSettingsRepository.updateBranchFeatureSettings.mockResolvedValue({
            _id: 'rest-1',
            name: 'Branch 1',
            usesDefaultFeatures: true,
        });

        const res = await service.resetBranchFeatureSettingsToDefault('rest-1', {
            userId: 'sa-1',
            role: UserRole.SUPER_ADMIN,
        });

        expect(platformSettingsRepository.updateBranchFeatureSettings).toHaveBeenCalledWith(
            'rest-1',
            expect.objectContaining({ checkoutEnabled: false }),
            true,
        );
        expect(res.usesDefaultFeatures).toBe(true);
        expect(res.effectiveFeatures.checkoutEnabled).toBe(false);
    });

    test('uses Redis cache for platform/branch features and invalidates on updates', async () => {
        const cachedPlatform = { ...DEFAULT_PLATFORM_FEATURES, chatbotEnabled: false };
        const getOrSetSpy = jest
            .spyOn(cacheHelper, 'getOrSetCachedJson')
            .mockResolvedValueOnce(cachedPlatform);
        const delKeysSpy = jest.spyOn(cacheHelper, 'deleteCacheKeys').mockResolvedValue(undefined);
        const delPatternSpy = jest.spyOn(cacheHelper, 'deleteCacheByPattern').mockResolvedValue(undefined);

        const { service, platformSettingsRepository, restaurantRepository } = createMocks();

        const fromCache = await service.getPlatformFeatures();
        expect(fromCache.chatbotEnabled).toBe(false);
        expect(platformSettingsRepository.getSettings).not.toHaveBeenCalled();

        getOrSetSpy.mockImplementationOnce(
            async (_k: string, _ttl: number, fetcher: () => Promise<unknown>) => fetcher(),
        );
        platformSettingsRepository.getSettings.mockResolvedValueOnce({
            features: { ...DEFAULT_PLATFORM_FEATURES, blogsEnabled: false },
        });
        const fromDb = await service.getPlatformFeatures();
        expect(fromDb.blogsEnabled).toBe(false);
        expect(getOrSetSpy).toHaveBeenCalledWith('cache:settings:platform', 900, expect.any(Function));

        platformSettingsRepository.upsertSettings.mockResolvedValueOnce({
            features: { ...DEFAULT_PLATFORM_FEATURES, blogsEnabled: true },
        });
        await service.updatePlatformFeatures(DEFAULT_PLATFORM_FEATURES, {
            userId: 'sa-1',
            role: UserRole.SUPER_ADMIN,
        });
        expect(delKeysSpy).toHaveBeenCalledWith('cache:settings:platform');
        expect(delPatternSpy).toHaveBeenCalledWith('cache:settings:branch:*');

        getOrSetSpy.mockResolvedValueOnce({
            restaurantId: 'rest-9',
            branchName: 'Cached Branch',
            usesDefaultFeatures: true,
            globalFeatures: DEFAULT_PLATFORM_FEATURES,
            branchFeatures: {
                checkoutEnabled: true,
                cartEnabled: true,
                paymentMethods: { stripe: true, cod: true },
                ratingsEnabled: true,
            },
            effectiveFeatures: {
                checkoutEnabled: true,
                cartEnabled: true,
                paymentMethods: { stripe: true, cod: true },
                ratingsEnabled: true,
            },
        });
        const cachedBranch = await service.getEffectiveBranchFeaturesForCustomer('rest-9');
        expect(cachedBranch.branchName).toBe('Cached Branch');
        expect(restaurantRepository.findRestaurantById).not.toHaveBeenCalled();

        getOrSetSpy.mockResolvedValueOnce(DEFAULT_PLATFORM_FEATURES);
        restaurantRepository.findRestaurantById.mockResolvedValueOnce({ _id: 'rest-9', name: 'Branch 9' });
        platformSettingsRepository.updateBranchFeatureSettings.mockResolvedValueOnce({
            _id: 'rest-9',
            name: 'Branch 9',
            usesDefaultFeatures: false,
            featureSettings: {
                checkoutEnabled: false,
                cartEnabled: true,
                paymentMethods: { stripe: true, cod: true },
                ratingsEnabled: true,
            },
        });
        await service.updateBranchFeatureSettings(
            'rest-9',
            {
                checkoutEnabled: false,
                cartEnabled: true,
                paymentMethods: { stripe: true, cod: true },
                ratingsEnabled: true,
            },
            { userId: 'sa-1', role: UserRole.SUPER_ADMIN },
        );
        expect(delKeysSpy).toHaveBeenCalledWith('cache:settings:branch:rest-9');

        getOrSetSpy.mockRestore();
        delKeysSpy.mockRestore();
        delPatternSpy.mockRestore();
    });
});
