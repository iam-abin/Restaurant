import { z } from 'zod';
import { DAYS_OF_WEEK } from '../types';
import {
    coercedNumberInRange,
    emailSchema,
    emptyToUndefined,
    enumSchema,
    mongoIdSchema,
    optionalBooleanFromInput,
    optionalCoercedNumberInRange,
    optionalPhone10DigitSchema,
    optionalTrimmedString,
    paginationQuerySchema,
    passwordSchema,
    phone10DigitSchema,
    trimmedString,
} from './common.validation';

const STAFF_ROLES = ['branchAdmin', 'branchExecutive'] as const;
const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const dayTimingSchema = z
    .object({
        day: enumSchema(DAYS_OF_WEEK, 'Day is required', 'Invalid day of week'),
        isOpen: z.boolean({ error: 'isOpen must be a boolean' }),
        openTime: z
            .string({ error: 'Opening time is required' })
            .trim()
            .regex(TIME_24H_REGEX, 'Use HH:mm format'),
        closeTime: z
            .string({ error: 'Closing time is required' })
            .trim()
            .regex(TIME_24H_REGEX, 'Use HH:mm format'),
    })
    .strict()
    .refine((val) => !val.isOpen || val.openTime < val.closeTime, {
        message: 'Closing time must be later than opening time when open',
        path: ['closeTime'],
    });

export const weeklyTimingBodySchema = z
    .object({
        weeklyTiming: z
            .array(dayTimingSchema, { error: 'weeklyTiming must be an array' })
            .length(7, 'Timing must include all 7 days of the week')
            .refine((items) => new Set(items.map((item) => item.day)).size === 7, {
                message: 'Each day of the week must appear exactly once',
            }),
    })
    .strict();

const validIsoDateSchema = z
    .string({ error: 'Date is required' })
    .trim()
    .regex(ISO_DATE_REGEX, 'Date must be in YYYY-MM-DD format')
    .refine((val) => {
        const [y, m, d] = val.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
    }, 'Invalid calendar date');

export const markBranchHolidaySchema = z
    .object({
        date: validIsoDateSchema,
        reason: trimmedString('Holiday reason', 2, 200),
    })
    .strict();

export const branchHolidayParamsSchema = z
    .object({
        restaurantId: mongoIdSchema('restaurantId'),
        date: validIsoDateSchema,
    })
    .strict();

export const restaurantUpdateSchema = z
    .object({
        name: trimmedString('Name', 1, 50),
        city: trimmedString('City', 2, 60),
        country: trimmedString('Country', 2, 60),
        deliveryTime: coercedNumberInRange('Delivery time', 1, 300, true),
        phone: phone10DigitSchema,
        image: optionalTrimmedString('Image', 2048),
        imageUrl: optionalTrimmedString('Image URL', 2048),
        clearImage: optionalBooleanFromInput('clearImage'),
    })
    .strict();

export const searchFilterRestaurantSchema = paginationQuerySchema
    .extend({
        searchText: optionalTrimmedString('Search text', 100),
        selectedCuisines: optionalTrimmedString('Selected cuisines', 500),
        cuisinesList: z.preprocess(
            (val) => {
                if (val === undefined || val === null || val === '') return undefined;
                return typeof val === 'string' ? [val] : val;
            },
            z.array(z.string().trim().min(1)).optional(),
        ),
        searchQuery: optionalTrimmedString('Search query', 100),
    })
    .strict();

export const getBranchesQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', 100),
        status: emptyToUndefined(z.enum(['active', 'blocked']).optional()),
    })
    .strict();

export const createBranchSchema = z
    .object({
        name: trimmedString('Branch name', 1, 50),
        address: trimmedString('Branch street address', 2, 150),
        city: trimmedString('City', 2, 60),
        country: trimmedString('Country', 2, 60),
        deliveryTime: optionalCoercedNumberInRange('Delivery time', 1, 300, true),
        phone: optionalPhone10DigitSchema,
        image: optionalTrimmedString('Image', 2048),
        imageUrl: optionalTrimmedString('Image URL', 2048),
    })
    .strict();

export const updateBranchSchema = z
    .object({
        name: optionalTrimmedString('Branch name', 50, 1),
        address: optionalTrimmedString('Branch street address', 150, 2),
        city: optionalTrimmedString('City', 60, 2),
        country: optionalTrimmedString('Country', 60, 2),
        deliveryTime: optionalCoercedNumberInRange('Delivery time', 1, 300, true),
        phone: optionalPhone10DigitSchema,
        image: optionalTrimmedString('Image', 2048),
        imageUrl: optionalTrimmedString('Image URL', 2048),
        clearImage: optionalBooleanFromInput('clearImage'),
    })
    .strict();

export const getBranchStaffQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', 100),
        role: emptyToUndefined(z.enum(STAFF_ROLES).optional()),
    })
    .strict();

export const createBranchStaffSchema = z
    .object({
        name: trimmedString('Staff name', 1, 50),
        email: emailSchema('Email'),
        password: passwordSchema(4, 50, 'Password'),
        phone: optionalPhone10DigitSchema,
        role: enumSchema(STAFF_ROLES, 'Role is required', 'Role must be branchAdmin or branchExecutive'),
    })
    .strict();

export const updateBranchStaffSchema = z
    .object({
        name: optionalTrimmedString('Staff name', 50, 1),
        phone: optionalPhone10DigitSchema,
        role: emptyToUndefined(z.enum(STAFF_ROLES).optional()),
        password: emptyToUndefined(passwordSchema(4, 50, 'New password').optional()),
    })
    .strict();
