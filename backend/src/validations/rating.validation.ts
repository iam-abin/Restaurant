import { z } from 'zod';
import { coercedNumberInRange, mongoIdSchema } from './common.validation';
import { MAX_RATING_VALUE, MIN_RATING_INPUT } from './validation-limits';

export const addRatingSchema = z
    .object({
        rating: coercedNumberInRange('Rating', MIN_RATING_INPUT, MAX_RATING_VALUE),
        restaurantId: mongoIdSchema('restaurantId'),
    })
    .strict();
