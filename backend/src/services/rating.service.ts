import { autoInjectable } from 'tsyringe';
import { IRating } from '../types';
import { RatingRepository, RestaurantRepository } from '../database/repositories';
import { IRatingDocument, IRestaurantDocument } from '../database/models';
import { BadRequestError, NotFoundError } from '../errors';
import { invalidateRestaurantCache } from '../helpers/cache.helper';
import { FeatureSettingsService } from './feature-settings.service';

@autoInjectable()
export class RatingService {
    constructor(
        private readonly restaurantRepository: RestaurantRepository,
        private readonly RatingRepository: RatingRepository,
        private readonly featureSettingsService?: FeatureSettingsService,
    ) {}

    public addRating = async (
        userId: string,
        ratingData: Omit<IRating, 'userId'>,
    ): Promise<IRatingDocument | null> => {
        const { restaurantId, rating } = ratingData;
        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantById(restaurantId);
        if (!restaurant) throw new NotFoundError('Restaurant not found');

        if (this.featureSettingsService) {
            const branchFeatureConfig =
                await this.featureSettingsService.getEffectiveBranchFeaturesForCustomer(restaurantId);
            if (!branchFeatureConfig.effectiveFeatures.ratingsEnabled) {
                throw new BadRequestError('Ratings and reviews are currently disabled for this branch');
            }
        }

        if (rating === 0) {
            await this.RatingRepository.deleteRating(userId, restaurantId);
            await invalidateRestaurantCache(restaurantId);
            return null;
        } else {
            const ratingResponse: IRatingDocument | null = await this.RatingRepository.updateRating({
                userId,
                ...ratingData,
            });
            await invalidateRestaurantCache(restaurantId);
            return ratingResponse;
        }
    };
}
