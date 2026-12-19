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

const parseJsonIfString = (val: unknown): unknown => {
    if (typeof val === 'string') {
        try {
            return JSON.parse(val);
        } catch {
            return val;
        }
    }
    return val;
};

const bannerSlotSchema = z.discriminatedUnion('kind', [
    z
        .object({
            kind: z.literal('existing'),
            url: z.string().trim().url('Invalid existing banner image URL'),
        })
        .strict(),
    z
        .object({
            kind: z.literal('new'),
            fileIndex: z.number().int().min(0).max(3),
        })
        .strict(),
]);

export const updateLandingShowcaseSchema = z
    .object({
        bannerSlots: z.preprocess(
            parseJsonIfString,
            z.array(bannerSlotSchema).max(4, 'Maximum 4 banner images are allowed').default([]),
        ),
        spotlightProductIds: z.preprocess(
            parseJsonIfString,
            z
                .array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid spotlight dish ID'))
                .max(3, 'Maximum 3 spotlight dishes can be selected')
                .default([]),
        ),
    })
    .strict();
