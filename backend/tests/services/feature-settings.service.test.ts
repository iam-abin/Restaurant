import 'reflect-metadata';
import { FeatureSettingsService } from '../../src/services/feature-settings.service';
import { ForbiddenError, NotFoundError } from '../../src/errors';
import { DEFAULT_PLATFORM_FEATURES } from '../../src/helpers/feature-settings.helper';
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
});
