import { IPublicShowcaseProduct } from './menu';

export type PaymentMethodType = 'stripe' | 'cod';

export const MAX_LANDING_BANNER_IMAGES = 4;
export const MAX_LANDING_SPOTLIGHT_DISHES = 3;

export interface IPaymentMethodFlags {
    stripe: boolean;
    cod: boolean;
}

export interface IBranchFeatureSettings {
    checkoutEnabled: boolean;
    cartEnabled: boolean;
    paymentMethods: IPaymentMethodFlags;
    ratingsEnabled: boolean;
}

export interface IPlatformFeatureSettings extends IBranchFeatureSettings {
    blogsEnabled: boolean;
    supportTicketsEnabled: boolean;
    chatbotEnabled: boolean;
}

export interface IBranchFeatureSettingsResponse {
    restaurantId: string;
    branchName?: string;
    usesDefaultFeatures: boolean;
    globalFeatures: IPlatformFeatureSettings;
    branchFeatures: IBranchFeatureSettings;
    effectiveFeatures: IBranchFeatureSettings;
}

export type LandingBannerSlotInput = { kind: 'existing'; url: string } | { kind: 'new'; fileIndex: number };

export interface ILandingShowcaseResponse {
    bannerImages: string[];
    spotlightProductIds: string[];
    spotlightProducts: IPublicShowcaseProduct[];
}
