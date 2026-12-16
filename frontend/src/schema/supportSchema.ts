import { z } from 'zod';
import {
    emailFieldSchema,
    optionalPhone10DigitFieldSchema,
    optionalTrimmedString,
    trimmedString,
} from './common';

export const TICKET_CATEGORY_VALUES = [
    'order_issue',
    'payment_refund',
    'delivery_delay',
    'account_login',
    'food_quality',
    'other',
] as const;

export const SUPPORT_PRIORITY_VALUES = ['low', 'medium', 'high'] as const;
export const SUPPORT_STATUS_VALUES = ['open', 'in_progress', 'resolved', 'closed'] as const;

export const contactUsSchema = z.object({
    name: trimmedString('Name', 2, 80),
    email: emailFieldSchema('Email'),
    phone: optionalPhone10DigitFieldSchema,
    subject: trimmedString('Subject', 3, 120),
    message: trimmedString('Message', 10, 2000),
});

export const raiseTicketSchema = z.object({
    category: z.enum(TICKET_CATEGORY_VALUES, {
        required_error: 'Category is required',
        invalid_type_error: 'Please select a valid category',
    }),
    priority: z.enum(SUPPORT_PRIORITY_VALUES),
    orderReference: optionalTrimmedString('Order reference', 60),
    subject: trimmedString('Subject', 3, 120),
    message: trimmedString('Message', 10, 2000),
});

export const updateSupportStatusSchema = z.object({
    status: z.enum(SUPPORT_STATUS_VALUES, {
        required_error: 'Status is required',
    }),
    adminNote: optionalTrimmedString('Admin response / note', 1000),
});

export type ContactUsFormSchema = z.infer<typeof contactUsSchema>;
export type RaiseTicketFormSchema = z.infer<typeof raiseTicketSchema>;
export type UpdateSupportStatusFormSchema = z.infer<typeof updateSupportStatusSchema>;
