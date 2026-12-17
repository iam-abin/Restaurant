import 'reflect-metadata';
import { RatingService } from '../../src/services/rating.service';
import { NotFoundError } from '../../src/errors';

describe('RatingService', () => {
    const createMocks = (ratingsEnabled: boolean = true) => {
        const restaurantRepository = {
            findRestaurantById: jest.fn(),
        };
        const ratingRepository = {
            deleteRating: jest.fn().mockResolvedValue(undefined),
            updateRating: jest.fn(),
        };
        const featureSettingsService = {
            getEffectiveBranchFeaturesForCustomer: jest.fn().mockResolvedValue({
                effectiveFeatures: {
                    checkoutEnabled: true,
                    cartEnabled: true,
                    paymentMethods: { stripe: true, cod: true },
                    ratingsEnabled,
                },
            }),
        };

        const service = new RatingService(
            restaurantRepository as never,
            ratingRepository as never,
            featureSettingsService as never,
        );
        return { service, restaurantRepository, ratingRepository, featureSettingsService };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('addRating throws NotFoundError if restaurant does not exist', async () => {
        const { service, restaurantRepository } = createMocks();
        restaurantRepository.findRestaurantById.mockResolvedValue(null);

        await expect(service.addRating('user-1', { restaurantId: 'rest-1', rating: 5 })).rejects.toThrow(
            NotFoundError,
        );
    });

    test('addRating throws when ratingsEnabled feature is disabled for the branch', async () => {
        const { service, restaurantRepository } = createMocks(false);
        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'rest-1' });

        await expect(service.addRating('user-1', { restaurantId: 'rest-1', rating: 4 })).rejects.toThrow(
            /Ratings and reviews are currently disabled/i,
        );
    });

    test('addRating deletes rating when value is 0 and updates rating otherwise', async () => {
        const { service, restaurantRepository, ratingRepository } = createMocks(true);
        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'rest-1' });

        const removed = await service.addRating('user-1', { restaurantId: 'rest-1', rating: 0 });
        expect(removed).toBeNull();
        expect(ratingRepository.deleteRating).toHaveBeenCalledWith('user-1', 'rest-1');

        ratingRepository.updateRating.mockResolvedValueOnce({ _id: 'rate-1', rating: 5 });
        const saved = await service.addRating('user-1', { restaurantId: 'rest-1', rating: 5 });
        expect(ratingRepository.updateRating).toHaveBeenCalledWith({
            userId: 'user-1',
            restaurantId: 'rest-1',
            rating: 5,
        });
        expect(saved).toMatchObject({ _id: 'rate-1', rating: 5 });
    });
});
