import { IBranchFeatureSettings, IPlatformFeatureSettings, PaymentMethodType } from '../types';
import { IRestaurantDocument } from '../database/models';
import { BadRequestError } from '../errors';

export const DEFAULT_PLATFORM_FEATURES: IPlatformFeatureSettings = {
    checkoutEnabled: true,
    cartEnabled: true,
    paymentMethods: {
        stripe: true,
        cod: true,
    },
    ratingsEnabled: true,
    blogsEnabled: true,
    supportTicketsEnabled: true,
};

export const normalizePlatformFeatures = (
    raw?: Partial<IPlatformFeatureSettings> | null,
): IPlatformFeatureSettings => ({
    checkoutEnabled:
        typeof raw?.checkoutEnabled === 'boolean'
            ? raw.checkoutEnabled
            : DEFAULT_PLATFORM_FEATURES.checkoutEnabled,
    cartEnabled:
        typeof raw?.cartEnabled === 'boolean' ? raw.cartEnabled : DEFAULT_PLATFORM_FEATURES.cartEnabled,
    paymentMethods: {
        stripe:
            typeof raw?.paymentMethods?.stripe === 'boolean'
                ? raw.paymentMethods.stripe
                : DEFAULT_PLATFORM_FEATURES.paymentMethods.stripe,
        cod:
            typeof raw?.paymentMethods?.cod === 'boolean'
                ? raw.paymentMethods.cod
                : DEFAULT_PLATFORM_FEATURES.paymentMethods.cod,
    },
    ratingsEnabled:
        typeof raw?.ratingsEnabled === 'boolean'
            ? raw.ratingsEnabled
            : DEFAULT_PLATFORM_FEATURES.ratingsEnabled,
    blogsEnabled:
        typeof raw?.blogsEnabled === 'boolean' ? raw.blogsEnabled : DEFAULT_PLATFORM_FEATURES.blogsEnabled,
    supportTicketsEnabled:
        typeof raw?.supportTicketsEnabled === 'boolean'
            ? raw.supportTicketsEnabled
            : DEFAULT_PLATFORM_FEATURES.supportTicketsEnabled,
});

export const pickBranchFeatures = (features: IPlatformFeatureSettings): IBranchFeatureSettings => ({
    checkoutEnabled: features.checkoutEnabled,
    cartEnabled: features.cartEnabled,
    paymentMethods: {
        stripe: features.paymentMethods.stripe,
        cod: features.paymentMethods.cod,
    },
    ratingsEnabled: features.ratingsEnabled,
});

export const normalizeBranchFeatures = (
    raw: Partial<IBranchFeatureSettings> | undefined | null,
    fallback: IBranchFeatureSettings,
): IBranchFeatureSettings => ({
    checkoutEnabled:
        typeof raw?.checkoutEnabled === 'boolean' ? raw.checkoutEnabled : fallback.checkoutEnabled,
    cartEnabled: typeof raw?.cartEnabled === 'boolean' ? raw.cartEnabled : fallback.cartEnabled,
    paymentMethods: {
        stripe:
            typeof raw?.paymentMethods?.stripe === 'boolean'
                ? raw.paymentMethods.stripe
                : fallback.paymentMethods.stripe,
        cod:
            typeof raw?.paymentMethods?.cod === 'boolean'
                ? raw.paymentMethods.cod
                : fallback.paymentMethods.cod,
    },
    ratingsEnabled: typeof raw?.ratingsEnabled === 'boolean' ? raw.ratingsEnabled : fallback.ratingsEnabled,
});

export const resolveEffectiveBranchFeatures = (
    globalFeatures: IPlatformFeatureSettings,
    restaurant?: Pick<IRestaurantDocument, 'usesDefaultFeatures' | 'featureSettings'> | null,
): {
    usesDefaultFeatures: boolean;
    branchFeatures: IBranchFeatureSettings;
    effectiveFeatures: IBranchFeatureSettings;
} => {
    const globalBranchDefaults = pickBranchFeatures(globalFeatures);
    const usesDefaultFeatures = restaurant?.usesDefaultFeatures !== false;
    const branchFeatures = usesDefaultFeatures
        ? globalBranchDefaults
        : normalizeBranchFeatures(restaurant?.featureSettings, globalBranchDefaults);

    const effectiveFeatures: IBranchFeatureSettings = {
        checkoutEnabled: globalFeatures.checkoutEnabled && branchFeatures.checkoutEnabled,
        cartEnabled: globalFeatures.cartEnabled && branchFeatures.cartEnabled,
        paymentMethods: {
            stripe: globalFeatures.paymentMethods.stripe && branchFeatures.paymentMethods.stripe,
            cod: globalFeatures.paymentMethods.cod && branchFeatures.paymentMethods.cod,
        },
        ratingsEnabled: globalFeatures.ratingsEnabled && branchFeatures.ratingsEnabled,
    };

    return { usesDefaultFeatures, branchFeatures, effectiveFeatures };
};

export const assertCheckoutAndPaymentAllowed = (
    effectiveFeatures: IBranchFeatureSettings,
    paymentMethod: PaymentMethodType,
): void => {
    if (!effectiveFeatures.checkoutEnabled) {
        throw new BadRequestError('Checkout is currently disabled for this branch');
    }
    if (!effectiveFeatures.paymentMethods.stripe && !effectiveFeatures.paymentMethods.cod) {
        throw new BadRequestError('No payment method is currently enabled for this branch');
    }
    if (paymentMethod === 'stripe' && !effectiveFeatures.paymentMethods.stripe) {
        throw new BadRequestError('Online payment (Stripe) is currently disabled');
    }
    if (paymentMethod === 'cod' && !effectiveFeatures.paymentMethods.cod) {
        throw new BadRequestError('Cash on Delivery is currently disabled');
    }
};
