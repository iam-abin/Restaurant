import { z } from 'zod';
import {
    coercedNumberInRange,
    emailSchema,
    emptyToUndefined,
    enumSchema,
    optionalCoercedNumberInRange,
    optionalPhone10DigitSchema,
    optionalTrimmedString,
    paginationQuerySchema,
    passwordSchema,
    phone10DigitSchema,
    trimmedString,
} from './common.validation';

const STAFF_ROLES = ['branchAdmin', 'branchExecutive'] as const;

export const restaurantUpdateSchema = z
    .object({
        name: trimmedString('Name', 1, 50),
        city: trimmedString('City', 2, 60),
        country: trimmedString('Country', 2, 60),
        deliveryTime: coercedNumberInRange('Delivery time', 1, 300, true),
        phone: phone10DigitSchema,
        image: optionalTrimmedString('Image', 2048),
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
    })
    .strict();
