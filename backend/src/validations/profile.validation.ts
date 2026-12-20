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

export const updateProfileSchema = z
    .object({
        name: trimmedString('Name', 1, 50),
        phone: phone10DigitSchema,
        address: trimmedString('Address', 1, 50),
        city: trimmedString('City', 2, 60),
        country: trimmedString('Country', 2, 60),
        image: emptyToUndefined(z.string({ error: 'Image must be a string' }).trim().optional()),
        imageUrl: optionalTrimmedString('Image URL', 2048),
        clearImage: optionalBooleanFromInput('clearImage'),
    })
    .strict();

export const getCustomersAdminQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', 100),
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
        name: optionalTrimmedString('Name', 50, 1),
        phone: optionalPhone10DigitSchema,
        isVerified: optionalBooleanFromInput('isVerified'),
        address: optionalTrimmedString('Address', 150, 1),
        city: optionalTrimmedString('City', 60, 2),
        country: optionalTrimmedString('Country', 60, 2),
    })
    .strict();
