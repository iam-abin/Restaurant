import { singleton } from 'tsyringe';
import {
    IPlatformSettingsDocument,
    IRestaurantDocument,
    PlatformSettingsModel,
    RestaurantModel,
} from '../models';
import { IBranchFeatureSettings, IPlatformFeatureSettings } from '../../types';

@singleton()
export class PlatformSettingsRepository {
    getSettings = async (): Promise<IPlatformSettingsDocument | null> => {
        return PlatformSettingsModel.findOne({ key: 'default' });
    };

    upsertSettings = async (
        features: IPlatformFeatureSettings,
        updatedBy?: string,
    ): Promise<IPlatformSettingsDocument> => {
        return PlatformSettingsModel.findOneAndUpdate(
            { key: 'default' },
            {
                $set: {
                    features,
                    ...(updatedBy ? { updatedBy } : {}),
                },
            },
            { new: true, upsert: true },
        );
    };

    upsertLandingShowcase = async (
        bannerImages: string[],
        spotlightProductIds: string[],
        updatedBy?: string,
    ): Promise<IPlatformSettingsDocument> => {
        return PlatformSettingsModel.findOneAndUpdate(
            { key: 'default' },
            {
                $set: {
                    landingShowcase: {
                        bannerImages,
                        spotlightProductIds,
                    },
                    ...(updatedBy ? { updatedBy } : {}),
                },
            },
            { new: true, upsert: true },
        );
    };

    upsertGeminiModel = async (
        geminiModel: string,
        updatedBy?: string,
    ): Promise<IPlatformSettingsDocument> => {
        return PlatformSettingsModel.findOneAndUpdate(
            { key: 'default' },
            {
                $set: {
                    geminiModel,
                    ...(updatedBy ? { updatedBy } : {}),
                },
            },
            { new: true, upsert: true },
        );
    };

    updateBranchFeatureSettings = async (
        restaurantId: string,
        featureSettings: IBranchFeatureSettings,
        usesDefaultFeatures: boolean,
    ): Promise<IRestaurantDocument | null> => {
        return RestaurantModel.findByIdAndUpdate(
            restaurantId,
            {
                $set: {
                    featureSettings,
                    usesDefaultFeatures,
                },
            },
            { new: true },
        ).lean<IRestaurantDocument | null>();
    };
}
