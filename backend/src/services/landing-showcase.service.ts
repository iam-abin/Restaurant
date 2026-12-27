import { autoInjectable } from 'tsyringe';
import { MenuModel } from '../database/models';
import { PlatformSettingsRepository } from '../database/repositories';
import { BadRequestError, ForbiddenError } from '../errors';
import { CACHE_LANDING_SHOWCASE_KEY, LANDING_CACHE_TTL_SECONDS } from '../constants';
import { deleteCacheKeys, getOrSetCachedJson } from '../helpers/cache.helper';
import {
    hydrateSpotlightProductsByIds,
    normalizeBannerImageUrls,
    normalizeUniqueObjectIds,
} from '../helpers/landing-showcase.helper';
import {
    ILandingShowcaseResponse,
    LandingBannerSlotInput,
    MAX_LANDING_BANNER_IMAGES,
    MAX_LANDING_SPOTLIGHT_DISHES,
    UserRole,
} from '../types';
import { S3Helper } from '../helpers/s3.helper';
import { ISettingsActor } from './feature-settings.service';

@autoInjectable()
export class LandingShowcaseService {
    constructor(
        private readonly platformSettingsRepository: PlatformSettingsRepository,
        private readonly s3Helper: S3Helper = new S3Helper(),
    ) {}

    public getLandingShowcase = async (): Promise<ILandingShowcaseResponse> => {
        return getOrSetCachedJson(CACHE_LANDING_SHOWCASE_KEY, LANDING_CACHE_TTL_SECONDS, async () => {
            const doc = await this.platformSettingsRepository.getSettings();
            const stored = doc?.landingShowcase;
            const bannerImages = normalizeBannerImageUrls(stored?.bannerImages ?? []);
            const rawIds = (stored?.spotlightProductIds ?? []).map((id) => id.toString());
            const spotlightProducts = await hydrateSpotlightProductsByIds(rawIds);

            return {
                bannerImages,
                spotlightProductIds: spotlightProducts.map((product) => product._id),
                spotlightProducts,
            };
        });
    };

    public updateLandingShowcase = async (
        input: {
            bannerSlots: LandingBannerSlotInput[];
            spotlightProductIds: string[];
        },
        actor: ISettingsActor,
    ): Promise<ILandingShowcaseResponse> => {
        if (actor.role !== UserRole.SUPER_ADMIN) {
            throw new ForbiddenError('Only superAdmin can modify landing page banner and spotlight dishes');
        }

        if (input.bannerSlots.length > MAX_LANDING_BANNER_IMAGES) {
            throw new BadRequestError(`Maximum ${MAX_LANDING_BANNER_IMAGES} banner images are allowed`);
        }

        const uniqueSpotlightIds = normalizeUniqueObjectIds(input.spotlightProductIds);
        if (input.spotlightProductIds.length > MAX_LANDING_SPOTLIGHT_DISHES) {
            throw new BadRequestError(
                `Maximum ${MAX_LANDING_SPOTLIGHT_DISHES} spotlight dishes can be selected`,
            );
        }

        if (uniqueSpotlightIds.length > 0) {
            const validCount = await MenuModel.countDocuments({
                _id: { $in: uniqueSpotlightIds },
                isGlobal: true,
                isClosed: { $ne: true },
            });
            if (validCount !== uniqueSpotlightIds.length) {
                throw new BadRequestError(
                    'One or more selected spotlight dishes are invalid or no longer active globally',
                );
            }
        }

        const previousSettings = await this.platformSettingsRepository.getSettings();
        const previousBanners = normalizeBannerImageUrls(
            previousSettings?.landingShowcase?.bannerImages ?? [],
        );

        const resolvedBannerImages = normalizeBannerImageUrls(input.bannerSlots.map((slot) => slot.url));

        await this.platformSettingsRepository.upsertLandingShowcase(
            resolvedBannerImages,
            uniqueSpotlightIds,
            actor.userId,
        );

        const activeBannerSet = new Set(resolvedBannerImages);
        await Promise.all(
            previousBanners
                .filter((oldUrl) => !activeBannerSet.has(oldUrl))
                .map((oldUrl) => this.s3Helper.deleteByUrlOrKey(oldUrl)),
        );

        const spotlightProducts = await hydrateSpotlightProductsByIds(uniqueSpotlightIds);
        await deleteCacheKeys(CACHE_LANDING_SHOWCASE_KEY);

        return {
            bannerImages: resolvedBannerImages,
            spotlightProductIds: spotlightProducts.map((product) => product._id),
            spotlightProducts,
        };
    };
}
