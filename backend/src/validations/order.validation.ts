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
        paymentMethod: enumSchema(
            ['stripe', 'cod'] as const,
            'Payment method is required',
            'Payment method must be stripe or cod',
        ).optional(),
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

export const stripeSessionParamsSchema = z
    .object({
        sessionId: z
            .string({ error: 'Stripe session ID is required' })
            .trim()
            .min(10, 'Invalid Stripe session ID')
            .max(255, 'Invalid Stripe session ID')
            .refine((value) => value.startsWith('cs_'), 'Invalid Stripe session ID'),
    })
    .strict();
