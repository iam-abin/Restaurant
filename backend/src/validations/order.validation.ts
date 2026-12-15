import { z } from 'zod';
import { OrderStatus } from '../types';
import { enumSchema, mongoIdSchema } from './common.validation';

const ALLOWED_ORDER_STATUSES = [
    OrderStatus.PREPARING,
    OrderStatus.OUT_FOR_DELIVERY,
    OrderStatus.DELIVERED,
] as const;

export const checkoutOrderSchema = z
    .object({
        restaurantId: mongoIdSchema('restaurantId'),
    })
    .strict();

export const updateOrderStatusSchema = z
    .object({
        status: enumSchema(
            ALLOWED_ORDER_STATUSES,
            'Status is required',
            `Status must be one of: ${ALLOWED_ORDER_STATUSES.join(', ')}`,
        ),
    })
    .strict();
