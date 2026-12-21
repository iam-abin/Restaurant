import { IPlatformFeatureSettings } from '../types';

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
    chatbotEnabled: true,
};
