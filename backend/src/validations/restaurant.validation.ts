import { z } from 'zod';
import { ISO_DATE_REGEX, STAFF_ROLES, TIME_24H_REGEX } from '../constants';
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
import {
    DAYS_IN_WEEK,
    MAX_BRANCH_ADDRESS_LENGTH,
    MAX_CITY_LENGTH,
    MAX_COUNTRY_LENGTH,
    MAX_DELIVERY_TIME_MINUTES,
    MAX_HOLIDAY_REASON_LENGTH,
    MAX_NAME_LENGTH,
    MAX_PASSWORD_LENGTH,
    MAX_SEARCH_LENGTH,
    MAX_SELECTED_CUISINES_LENGTH,
    MAX_URL_LENGTH,
    MIN_BRANCH_ADDRESS_LENGTH,
    MIN_CITY_LENGTH,
    MIN_COUNTRY_LENGTH,
    MIN_DELIVERY_TIME_MINUTES,
    MIN_HOLIDAY_REASON_LENGTH,
    MIN_NAME_LENGTH,
    MIN_PASSWORD_LENGTH,
} from './validation-limits';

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
            .length(DAYS_IN_WEEK, `Timing must include all ${DAYS_IN_WEEK} days of the week`)
            .refine((items) => new Set(items.map((item) => item.day)).size === DAYS_IN_WEEK, {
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
        reason: trimmedString('Holiday reason', MIN_HOLIDAY_REASON_LENGTH, MAX_HOLIDAY_REASON_LENGTH),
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
        name: trimmedString('Name', MIN_NAME_LENGTH, MAX_NAME_LENGTH),
        city: trimmedString('City', MIN_CITY_LENGTH, MAX_CITY_LENGTH),
        country: trimmedString('Country', MIN_COUNTRY_LENGTH, MAX_COUNTRY_LENGTH),
        deliveryTime: coercedNumberInRange(
            'Delivery time',
            MIN_DELIVERY_TIME_MINUTES,
            MAX_DELIVERY_TIME_MINUTES,
            true,
        ),
        phone: phone10DigitSchema,
        image: optionalTrimmedString('Image', MAX_URL_LENGTH),
        imageUrl: optionalTrimmedString('Image URL', MAX_URL_LENGTH),
        clearImage: optionalBooleanFromInput('clearImage'),
    })
    .strict();

export const searchFilterRestaurantSchema = paginationQuerySchema
    .extend({
        searchText: optionalTrimmedString('Search text', MAX_SEARCH_LENGTH),
        selectedCuisines: optionalTrimmedString('Selected cuisines', MAX_SELECTED_CUISINES_LENGTH),
        cuisinesList: z.preprocess(
            (val) => {
                if (val === undefined || val === null || val === '') return undefined;
                return typeof val === 'string' ? [val] : val;
            },
            z.array(z.string().trim().min(1)).optional(),
        ),
        searchQuery: optionalTrimmedString('Search query', MAX_SEARCH_LENGTH),
    })
    .strict();

export const getBranchesQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        status: emptyToUndefined(z.enum(['active', 'blocked']).optional()),
    })
    .strict();

export const createBranchSchema = z
    .object({
        name: trimmedString('Branch name', MIN_NAME_LENGTH, MAX_NAME_LENGTH),
        address: trimmedString('Branch street address', MIN_BRANCH_ADDRESS_LENGTH, MAX_BRANCH_ADDRESS_LENGTH),
        city: trimmedString('City', MIN_CITY_LENGTH, MAX_CITY_LENGTH),
        country: trimmedString('Country', MIN_COUNTRY_LENGTH, MAX_COUNTRY_LENGTH),
        deliveryTime: optionalCoercedNumberInRange(
            'Delivery time',
            MIN_DELIVERY_TIME_MINUTES,
            MAX_DELIVERY_TIME_MINUTES,
            true,
        ),
        phone: optionalPhone10DigitSchema,
        image: optionalTrimmedString('Image', MAX_URL_LENGTH),
        imageUrl: optionalTrimmedString('Image URL', MAX_URL_LENGTH),
    })
    .strict();

export const updateBranchSchema = z
    .object({
        name: optionalTrimmedString('Branch name', MAX_NAME_LENGTH, MIN_NAME_LENGTH),
        address: optionalTrimmedString(
            'Branch street address',
            MAX_BRANCH_ADDRESS_LENGTH,
            MIN_BRANCH_ADDRESS_LENGTH,
        ),
        city: optionalTrimmedString('City', MAX_CITY_LENGTH, MIN_CITY_LENGTH),
        country: optionalTrimmedString('Country', MAX_COUNTRY_LENGTH, MIN_COUNTRY_LENGTH),
        deliveryTime: optionalCoercedNumberInRange(
            'Delivery time',
            MIN_DELIVERY_TIME_MINUTES,
            MAX_DELIVERY_TIME_MINUTES,
            true,
        ),
        phone: optionalPhone10DigitSchema,
        image: optionalTrimmedString('Image', MAX_URL_LENGTH),
        imageUrl: optionalTrimmedString('Image URL', MAX_URL_LENGTH),
        clearImage: optionalBooleanFromInput('clearImage'),
    })
    .strict();

export const getBranchStaffQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        role: emptyToUndefined(z.enum(STAFF_ROLES).optional()),
    })
    .strict();

export const createBranchStaffSchema = z
    .object({
        name: trimmedString('Staff name', MIN_NAME_LENGTH, MAX_NAME_LENGTH),
        email: emailSchema('Email'),
        password: passwordSchema(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH, 'Password'),
        phone: optionalPhone10DigitSchema,
        role: enumSchema(STAFF_ROLES, 'Role is required', 'Role must be branchAdmin or branchExecutive'),
    })
    .strict();

export const updateBranchStaffSchema = z
    .object({
        name: optionalTrimmedString('Staff name', MAX_NAME_LENGTH, MIN_NAME_LENGTH),
        phone: optionalPhone10DigitSchema,
        role: emptyToUndefined(z.enum(STAFF_ROLES).optional()),
        password: emptyToUndefined(
            passwordSchema(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH, 'New password').optional(),
        ),
    })
    .strict();
