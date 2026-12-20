import { z } from 'zod';
import { ALLOWED_ORDER_STATUSES, EMAIL_PATTERN } from '../constants';
import { enumSchema, mongoIdSchema } from './common.validation';
import {
    EMAIL_OR_PHONE_REGEX,
    MAX_ORDER_CONTACT_LENGTH,
    MAX_ORDER_CUSTOMER_NAME_LENGTH,
    MAX_ORDER_ITEMS_COUNT,
    MAX_ORDER_ITEM_QUANTITY,
    MAX_ORDER_PHONE_LENGTH,
    MAX_PHONE_DIGITS,
    MAX_STRIPE_SESSION_ID_LENGTH,
    MIN_ORDER_CONTACT_LENGTH,
    MIN_ORDER_CUSTOMER_NAME_LENGTH,
    MIN_ORDER_ITEMS_COUNT,
    MIN_ORDER_ITEM_QUANTITY,
    MIN_PHONE_DIGITS,
    MIN_STRICT_ORDER_CONTACT_LENGTH,
    MIN_STRIPE_SESSION_ID_LENGTH,
    PHONE_INTERNATIONAL_REGEX,
} from './validation-limits';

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
            .min(MIN_STRIPE_SESSION_ID_LENGTH, 'Invalid Stripe session ID')
            .max(MAX_STRIPE_SESSION_ID_LENGTH, 'Invalid Stripe session ID')
            .refine((value) => value.startsWith('cs_'), 'Invalid Stripe session ID'),
    })
    .strict();

export const pendingCashOrdersQuerySchema = z
    .object({
        contact: z
            .string({ error: 'Customer email ID or mobile number is required' })
            .trim()
            .min(MIN_ORDER_CONTACT_LENGTH, 'Enter customer email ID or mobile number')
            .max(MAX_ORDER_CONTACT_LENGTH, 'Contact value is too long'),
    })
    .strict();

export const collectCashPaymentSchema = z
    .object({
        customerContact: z
            .string({ error: 'Customer email ID or mobile number is required' })
            .trim()
            .min(MIN_STRICT_ORDER_CONTACT_LENGTH, 'Enter a valid email ID or mobile number')
            .max(MAX_ORDER_CONTACT_LENGTH, 'Contact value is too long')
            .refine(
                (val) => {
                    if (!EMAIL_OR_PHONE_REGEX.test(val)) return false;
                    if (val.includes('@')) return true;
                    const digits = val.replace(/\D/g, '');
                    return digits.length >= MIN_PHONE_DIGITS && digits.length <= MAX_PHONE_DIGITS;
                },
                { message: 'Enter a valid email ID or 7-15 digit mobile phone number' },
            ),
    })
    .strict();

const isValidOptionalPhone = (value?: string): boolean => {
    const trimmed = value?.trim() || '';
    if (!trimmed) return true;
    const digits = trimmed.replace(/\D/g, '');
    return (
        PHONE_INTERNATIONAL_REGEX.test(trimmed) &&
        digits.length >= MIN_PHONE_DIGITS &&
        digits.length <= MAX_PHONE_DIGITS
    );
};

export const createCashOrderSchema = z
    .object({
        customerName: z
            .string({ error: 'Customer name is required' })
            .trim()
            .min(
                MIN_ORDER_CUSTOMER_NAME_LENGTH,
                `Customer name must be at least ${MIN_ORDER_CUSTOMER_NAME_LENGTH} characters`,
            )
            .max(MAX_ORDER_CUSTOMER_NAME_LENGTH, 'Customer name is too long'),
        customerEmail: z
            .string()
            .trim()
            .max(MAX_ORDER_CONTACT_LENGTH, 'Email ID is too long')
            .refine((val) => !val || EMAIL_PATTERN.test(val), 'Enter a valid email ID')
            .optional(),
        customerPhone: z
            .string()
            .trim()
            .max(MAX_ORDER_PHONE_LENGTH, 'Mobile number is too long')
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
                            .min(
                                MIN_ORDER_ITEM_QUANTITY,
                                `Quantity must be at least ${MIN_ORDER_ITEM_QUANTITY}`,
                            )
                            .max(
                                MAX_ORDER_ITEM_QUANTITY,
                                `Maximum ${MAX_ORDER_ITEM_QUANTITY} units per item`,
                            ),
                    })
                    .strict(),
            )
            .min(MIN_ORDER_ITEMS_COUNT, 'Select at least one menu item')
            .max(MAX_ORDER_ITEMS_COUNT, 'Too many items in one order'),
    })
    .strict()
    .refine((data) => Boolean(data.customerEmail?.trim() || data.customerPhone?.trim()), {
        message: 'Enter customer email ID or mobile phone number',
        path: ['customerPhone'],
    });
