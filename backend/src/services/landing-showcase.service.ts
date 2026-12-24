import { autoInjectable } from 'tsyringe';
import { MenuModel } from '../database/models';
import { PlatformSettingsRepository } from '../database/repositories';
import { BadRequestError, ForbiddenError } from '../errors';
import { CACHE_LANDING_SHOWCASE_KEY, LANDING_CACHE_TTL_SECONDS } from '../constants';
import { deleteCacheKeys, getCachedJson, setCachedJson } from '../helpers/cache.helper';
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
        const cached = await getCachedJson<ILandingShowcaseResponse>(CACHE_LANDING_SHOWCASE_KEY);
        if (cached) return cached;

        const doc = await this.platformSettingsRepository.getSettings();
        const stored = doc?.landingShowcase;
        const bannerImages = normalizeBannerImageUrls(stored?.bannerImages ?? []);
        const rawIds = (stored?.spotlightProductIds ?? []).map((id) => id.toString());
        const spotlightProducts = await hydrateSpotlightProductsByIds(rawIds);

        const response: ILandingShowcaseResponse = {
            bannerImages,
            spotlightProductIds: spotlightProducts.map((product) => product._id),
            spotlightProducts,
        };
        await setCachedJson(CACHE_LANDING_SHOWCASE_KEY, response, LANDING_CACHE_TTL_SECONDS);
        return response;
    };

    public updateLandingShowcase = async (
        input: {
            bannerSlots: LandingBannerSlotInput[];
            spotlightProductIds: string[];
        },
        files: Express.Multer.File[],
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

        const uploadedUrlByIndex = new Map<number, string>();
        const newFileIndices = Array.from(
            new Set(
                input.bannerSlots
                    .filter((slot): slot is { kind: 'new'; fileIndex: number } => slot.kind === 'new')
                    .map((slot) => slot.fileIndex),
            ),
        );

        await Promise.all(
            newFileIndices.map(async (fileIndex) => {
                const file = files[fileIndex];
                if (!file) {
                    throw new BadRequestError(`Missing uploaded image file for banner slot ${fileIndex + 1}`);
                }
                const uploadedUrl = await this.s3Helper.uploadMulterFile(file, 'banners');
                if (!uploadedUrl) {
                    throw new BadRequestError('Failed to upload banner image to storage');
                }
                uploadedUrlByIndex.set(fileIndex, uploadedUrl);
            }),
        );

        const previousSettings = await this.platformSettingsRepository.getSettings();
        const previousBanners = normalizeBannerImageUrls(
            previousSettings?.landingShowcase?.bannerImages ?? [],
        );

        const resolvedBannerImages = normalizeBannerImageUrls(
            input.bannerSlots.map((slot) => {
                return slot.kind === 'existing' ? slot.url : (uploadedUrlByIndex.get(slot.fileIndex) ?? '');
            }),
        );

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
