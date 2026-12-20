import { z } from 'zod';
import {
    emptyToUndefined,
    optionalBooleanFromInput,
    optionalMongoIdSchema,
    optionalPhone10DigitSchema,
    optionalTrimmedString,
    paginationQuerySchema,
    phone10DigitSchema,
    trimmedString,
} from './common.validation';
import {
    MAX_ADDRESS_LENGTH,
    MAX_CITY_LENGTH,
    MAX_COUNTRY_LENGTH,
    MAX_NAME_LENGTH,
    MAX_PROFILE_ADDRESS_LENGTH,
    MAX_SEARCH_LENGTH,
    MAX_URL_LENGTH,
    MIN_ADDRESS_LENGTH,
    MIN_CITY_LENGTH,
    MIN_COUNTRY_LENGTH,
    MIN_NAME_LENGTH,
} from './validation-limits';

export const updateProfileSchema = z
    .object({
        name: trimmedString('Name', MIN_NAME_LENGTH, MAX_NAME_LENGTH),
        phone: phone10DigitSchema,
        address: trimmedString('Address', MIN_ADDRESS_LENGTH, MAX_ADDRESS_LENGTH),
        city: trimmedString('City', MIN_CITY_LENGTH, MAX_CITY_LENGTH),
        country: trimmedString('Country', MIN_COUNTRY_LENGTH, MAX_COUNTRY_LENGTH),
        image: emptyToUndefined(z.string({ error: 'Image must be a string' }).trim().optional()),
        imageUrl: optionalTrimmedString('Image URL', MAX_URL_LENGTH),
        clearImage: optionalBooleanFromInput('clearImage'),
    })
    .strict();

export const getCustomersAdminQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        branchId: optionalMongoIdSchema('branchId'),
        status: emptyToUndefined(z.enum(['active', 'blocked', 'verified', 'unverified']).optional()),
    })
    .strict();

export const getCustomerOrdersQuerySchema = paginationQuerySchema
    .extend({
        branchId: optionalMongoIdSchema('branchId'),
    })
    .strict();

export const updateCustomerAdminSchema = z
    .object({
        name: optionalTrimmedString('Name', MAX_NAME_LENGTH, MIN_NAME_LENGTH),
        phone: optionalPhone10DigitSchema,
        isVerified: optionalBooleanFromInput('isVerified'),
        address: optionalTrimmedString('Address', MAX_PROFILE_ADDRESS_LENGTH, MIN_ADDRESS_LENGTH),
        city: optionalTrimmedString('City', MAX_CITY_LENGTH, MIN_CITY_LENGTH),
        country: optionalTrimmedString('Country', MAX_COUNTRY_LENGTH, MIN_COUNTRY_LENGTH),
    })
    .strict();
