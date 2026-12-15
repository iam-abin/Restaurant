import { z } from 'zod';
import { coercedNumberInRange, mongoIdSchema } from './common.validation';

export const addRatingSchema = z
    .object({
        rating: coercedNumberInRange('Rating', 0, 5),
        restaurantId: mongoIdSchema('restaurantId'),
    })
    .strict();
