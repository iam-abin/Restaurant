import { z } from 'zod';
import { UserRole } from '../types';
import {
    coercedNumberInRange,
    emailFieldSchema,
    MAX_DELIVERY_TIME,
    MIN_DELIVERY_TIME,
    optionalCoercedNumberInRange,
    optionalImageFileSchema,
    optionalPhone10DigitFieldSchema,
    passwordFieldSchema,
    phone10DigitFieldSchema,
    trimmedString,
} from './common';

const STAFF_ROLES = [UserRole.BRANCH_ADMIN, UserRole.BRANCH_EXECUTIVE] as const;

export const restaurantFromSchema = z.object({
    name: trimmedString('Name', 1, 50),
    city: trimmedString('City', 2, 60),
    country: trimmedString('Country', 2, 60),
    deliveryTime: coercedNumberInRange('Delivery time', MIN_DELIVERY_TIME, MAX_DELIVERY_TIME, true),
    phone: phone10DigitFieldSchema,
    image: optionalImageFileSchema,
});

export const branchFormSchema = z.object({
    name: trimmedString('Branch name', 1, 50),
    address: trimmedString('Branch street address', 2, 150),
    city: trimmedString('City', 2, 60),
    country: trimmedString('Country', 2, 60),
    deliveryTime: optionalCoercedNumberInRange('Delivery time', MIN_DELIVERY_TIME, MAX_DELIVERY_TIME, true),
    phone: optionalPhone10DigitFieldSchema,
    image: optionalImageFileSchema,
});

export const createBranchStaffSchema = z.object({
    name: trimmedString('Staff name', 1, 50),
    email: emailFieldSchema('Email'),
    password: passwordFieldSchema(4, 50, 'Password'),
    phone: optionalPhone10DigitFieldSchema,
    role: z.enum(STAFF_ROLES, {
        required_error: 'Role is required',
        invalid_type_error: 'Role must be branchAdmin or branchExecutive',
    }),
});

export const updateBranchStaffSchema = z.object({
    name: trimmedString('Staff name', 1, 50),
    phone: optionalPhone10DigitFieldSchema,
    role: z.enum(STAFF_ROLES, {
        required_error: 'Role is required',
        invalid_type_error: 'Role must be branchAdmin or branchExecutive',
    }),
    password: z
        .string()
        .trim()
        .optional()
        .refine((val) => !val || (val.length >= 4 && val.length <= 50), {
            message: 'New password must be between 4 and 50 characters',
        }),
});

export type RestaurantFormSchema = z.infer<typeof restaurantFromSchema>;
export type BranchFormSchema = z.infer<typeof branchFormSchema>;
export type CreateBranchStaffFormSchema = z.infer<typeof createBranchStaffSchema>;
export type UpdateBranchStaffFormSchema = z.infer<typeof updateBranchStaffSchema>;
