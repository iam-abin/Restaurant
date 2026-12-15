import { z } from 'zod';
import { coercedNumberInRange, mongoIdSchema } from './common.validation';

const CART_MIN_QUANTITY = 1;
const CART_MAX_QUANTITY = 10;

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
