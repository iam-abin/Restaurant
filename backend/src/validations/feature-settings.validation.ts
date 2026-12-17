import { z } from 'zod';

const paymentMethodFlagsSchema = z
    .object({
        stripe: z.boolean({ error: 'paymentMethods.stripe must be a boolean' }),
        cod: z.boolean({ error: 'paymentMethods.cod must be a boolean' }),
    })
    .strict();

export const updateBranchFeatureSettingsSchema = z
    .object({
        checkoutEnabled: z.boolean({ error: 'checkoutEnabled must be a boolean' }),
        cartEnabled: z.boolean({ error: 'cartEnabled must be a boolean' }),
        paymentMethods: paymentMethodFlagsSchema,
        ratingsEnabled: z.boolean({ error: 'ratingsEnabled must be a boolean' }),
    })
    .strict();

export const updatePlatformFeatureSettingsSchema = updateBranchFeatureSettingsSchema
    .extend({
        blogsEnabled: z.boolean({ error: 'blogsEnabled must be a boolean' }),
        supportTicketsEnabled: z.boolean({ error: 'supportTicketsEnabled must be a boolean' }),
    })
    .strict();
