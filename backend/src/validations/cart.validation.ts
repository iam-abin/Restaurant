import { z } from 'zod';
import { coercedNumberInRange, mongoIdSchema } from './common.validation';
import { CART_MAX_QUANTITY, CART_MIN_QUANTITY } from './validation-limits';

export const addToCartSchema = z
    .object({
        itemId: mongoIdSchema('itemId'),
        restaurantId: mongoIdSchema('restaurantId'),
    })
    .strict();

export const updateCartSchema = z
    .object({
        quantity: coercedNumberInRange('Quantity', CART_MIN_QUANTITY, CART_MAX_QUANTITY, true),
    })
    .strict();
