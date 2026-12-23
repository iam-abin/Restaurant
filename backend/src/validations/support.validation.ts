import { z } from 'zod';
import {
    SUPPORT_PRIORITIES,
    SUPPORT_REQUEST_STATUSES,
    SUPPORT_REQUEST_TYPES,
    TICKET_CATEGORIES,
} from '../types';
import {
    emptyToUndefined,
    enumSchema,
    nonDisposableEmailSchema,
    optionalPhone10DigitSchema,
    optionalTrimmedString,
    paginationQuerySchema,
    trimmedString,
} from './common.validation';
import {
    MAX_SEARCH_LENGTH,
    SUPPORT_ADMIN_NOTE_MAX_LENGTH,
    SUPPORT_MESSAGE_MAX_LENGTH,
    SUPPORT_MESSAGE_MIN_LENGTH,
    SUPPORT_NAME_MAX_LENGTH,
    SUPPORT_NAME_MIN_LENGTH,
    SUPPORT_ORDER_REF_MAX_LENGTH,
    SUPPORT_SUBJECT_MAX_LENGTH,
    SUPPORT_SUBJECT_MIN_LENGTH,
} from './validation-limits';

export const createContactUsSchema = z
    .object({
        name: trimmedString('Name', SUPPORT_NAME_MIN_LENGTH, SUPPORT_NAME_MAX_LENGTH),
        email: nonDisposableEmailSchema('Email'),
        phone: optionalPhone10DigitSchema.transform((val) => (val !== undefined ? String(val) : undefined)),
        subject: trimmedString('Subject', SUPPORT_SUBJECT_MIN_LENGTH, SUPPORT_SUBJECT_MAX_LENGTH),
        message: trimmedString('Message', SUPPORT_MESSAGE_MIN_LENGTH, SUPPORT_MESSAGE_MAX_LENGTH),
    })
    .strict();

export const createSupportTicketSchema = z
    .object({
        category: enumSchema(
            TICKET_CATEGORIES as [string, ...string[]],
            'Category is required',
            `Category must be one of ${TICKET_CATEGORIES.join(', ')}`,
        ),
        priority: emptyToUndefined(
            z
                .enum(SUPPORT_PRIORITIES as [string, ...string[]])
                .optional()
                .default('medium'),
        ),
        orderReference: optionalTrimmedString('Order reference', SUPPORT_ORDER_REF_MAX_LENGTH),
        subject: trimmedString('Subject', SUPPORT_SUBJECT_MIN_LENGTH, SUPPORT_SUBJECT_MAX_LENGTH),
        message: trimmedString('Message', SUPPORT_MESSAGE_MIN_LENGTH, SUPPORT_MESSAGE_MAX_LENGTH),
    })
    .strict();

export const customerTicketsQuerySchema = paginationQuerySchema
    .extend({
        status: emptyToUndefined(z.enum(SUPPORT_REQUEST_STATUSES as [string, ...string[]]).optional()),
    })
    .strict();

export const adminListSupportQuerySchema = paginationQuerySchema
    .extend({
        type: emptyToUndefined(z.enum(SUPPORT_REQUEST_TYPES as [string, ...string[]]).optional()),
        status: emptyToUndefined(z.enum(SUPPORT_REQUEST_STATUSES as [string, ...string[]]).optional()),
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
    })
    .strict();

export const updateSupportStatusSchema = z
    .object({
        status: enumSchema(
            SUPPORT_REQUEST_STATUSES as [string, ...string[]],
            'Status is required',
            `Status must be one of ${SUPPORT_REQUEST_STATUSES.join(', ')}`,
        ),
        adminNote: optionalTrimmedString('Admin note', SUPPORT_ADMIN_NOTE_MAX_LENGTH),
    })
    .strict();
