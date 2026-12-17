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
}

export interface IBranchFeatureSettingsResponse {
    restaurantId: string;
    branchName?: string;
    usesDefaultFeatures: boolean;
    globalFeatures: IPlatformFeatureSettings;
    branchFeatures: IBranchFeatureSettings;
    effectiveFeatures: IBranchFeatureSettings;
}
