export { MAX_LANDING_BANNER_IMAGES, MAX_LANDING_SPOTLIGHT_DISHES } from '../validations/validation-limits';

export type PaymentMethodType = 'stripe' | 'cod';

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

export interface ILandingShowcaseStored {
    bannerImages: string[];
    spotlightProductIds: string[];
}

export interface ILandingShowcaseProductBranch {
    _id: string;
    name: string;
    city: string;
    country: string;
    deliveryTime: number;
    imageUrl: string;
}

export interface ILandingShowcaseProductSummary {
    _id: string;
    name: string;
    description: string;
    price: number;
    salePrice: number;
    imageUrl: string;
    cuisine: string;
    categoryId?: string | null;
    categoryName?: string | null;
    subCategoryId?: string | null;
    subCategoryName?: string | null;
    featured: boolean;
    availableBranchesCount: number;
    availableBranches: ILandingShowcaseProductBranch[];
}

export interface ILandingShowcaseResponse {
    bannerImages: string[];
    spotlightProductIds: string[];
    spotlightProducts: ILandingShowcaseProductSummary[];
}
