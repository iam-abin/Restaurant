import { z } from 'zod';
import { OrderStatus } from '../types';
import { enumSchema, mongoIdSchema } from './common.validation';

const ALLOWED_ORDER_STATUSES = [OrderStatus.PREPARING, OrderStatus.DELIVERED] as const;

export const checkoutOrderSchema = z
    .object({
        restaurantId: mongoIdSchema('restaurantId'),
        orderType: enumSchema(
            ['take_home', 'dine_in'] as const,
            'Order type is required',
            'Order type must be take_home or dine_in',
        ).optional(),
        paymentMethod: enumSchema(
            ['stripe', 'cod', 'cash'] as const,
            'Payment method is required',
            'Payment method must be stripe, cod, or cash',
        )
            .transform((val) => (val === 'cash' ? ('cod' as const) : val))
            .optional(),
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

const EMAIL_OR_PHONE_REGEX = /(^[^\s@]+@[^\s@]+\.[^\s@]+$)|(^[+\d][\d\s-]{6,18}$)/;

export const pendingCashOrdersQuerySchema = z
    .object({
        contact: z
            .string({ error: 'Customer email ID or mobile number is required' })
            .trim()
            .min(3, 'Enter customer email ID or mobile number')
            .max(120, 'Contact value is too long'),
    })
    .strict();

export const collectCashPaymentSchema = z
    .object({
        customerContact: z
            .string({ error: 'Customer email ID or mobile number is required' })
            .trim()
            .min(5, 'Enter a valid email ID or mobile number')
            .max(120, 'Contact value is too long')
            .refine(
                (val) => {
                    if (!EMAIL_OR_PHONE_REGEX.test(val)) return false;
                    if (val.includes('@')) return true;
                    const digits = val.replace(/\D/g, '');
                    return digits.length >= 7 && digits.length <= 15;
                },
                { message: 'Enter a valid email ID or 7-15 digit mobile phone number' },
            ),
    })
    .strict();

const isValidOptionalPhone = (value?: string): boolean => {
    const trimmed = value?.trim() || '';
    if (!trimmed) return true;
    const digits = trimmed.replace(/\D/g, '');
    return /^[+\d][\d\s-]{6,18}$/.test(trimmed) && digits.length >= 7 && digits.length <= 15;
};

export const createCashOrderSchema = z
    .object({
        customerName: z
            .string({ error: 'Customer name is required' })
            .trim()
            .min(2, 'Customer name must be at least 2 characters')
            .max(80, 'Customer name is too long'),
        customerEmail: z
            .string()
            .trim()
            .max(120, 'Email ID is too long')
            .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Enter a valid email ID')
            .optional(),
        customerPhone: z
            .string()
            .trim()
            .max(25, 'Mobile number is too long')
            .refine(isValidOptionalPhone, 'Enter a valid 7-15 digit mobile phone number')
            .optional(),
        orderType: enumSchema(
            ['take_home', 'dine_in'] as const,
            'Order type is required',
            'Order type must be take_home or dine_in',
        ).optional(),
        items: z
            .array(
                z
                    .object({
                        menuItemId: mongoIdSchema('menuItemId'),
                        quantity: z
                            .number({ error: 'Quantity must be a number' })
                            .int('Quantity must be a whole number')
                            .min(1, 'Quantity must be at least 1')
                            .max(50, 'Maximum 50 units per item'),
                    })
                    .strict(),
            )
            .min(1, 'Select at least one menu item')
            .max(40, 'Too many items in one order'),
    })
    .strict()
    .refine((data) => Boolean(data.customerEmail?.trim() || data.customerPhone?.trim()), {
        message: 'Enter customer email ID or mobile phone number',
        path: ['customerPhone'],
    });
