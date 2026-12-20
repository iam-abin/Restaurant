import { z } from 'zod';
import { COMPANY_USER_ROLES, UserRole } from '../types';
import {
    emailSchema,
    emptyToUndefined,
    enumSchema,
    optionalMongoIdSchema,
    optionalPhone10DigitSchema,
    optionalTrimmedString,
    paginationQuerySchema,
    passwordSchema,
    permissionNameSchema,
    trimmedString,
} from './common.validation';
import {
    MAX_NAME_LENGTH,
    MAX_PASSWORD_LENGTH,
    MAX_ROLE_NAME_LENGTH,
    MAX_SEARCH_LENGTH,
    MIN_NAME_LENGTH,
    MIN_PASSWORD_LENGTH,
    MIN_ROLE_NAME_LENGTH,
} from './validation-limits';

const ASSIGNABLE_COMPANY_ROLES = COMPANY_USER_ROLES.filter((role) => role !== UserRole.SUPER_ADMIN) as [
    string,
    ...string[],
];

export const rolePermissionSchema = z
    .object({
        roleName: trimmedString('roleName', MIN_ROLE_NAME_LENGTH, MAX_ROLE_NAME_LENGTH),
        permissionName: permissionNameSchema,
    })
    .strict();

export const resetRolePermissionsSchema = z
    .object({
        roleName: trimmedString('roleName', MIN_ROLE_NAME_LENGTH, MAX_ROLE_NAME_LENGTH),
    })
    .strict();

export const setUserPermissionSchema = z
    .object({
        permissionName: permissionNameSchema,
        effect: enumSchema(['allow', 'deny'], 'effect is required', 'effect must be allow or deny'),
    })
    .strict();

export const removeUserPermissionSchema = z
    .object({
        permissionName: permissionNameSchema,
    })
    .strict();

export const createCompanyUserSchema = z
    .object({
        name: trimmedString('Name', MIN_NAME_LENGTH, MAX_NAME_LENGTH),
        email: emailSchema('Email'),
        password: passwordSchema(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH, 'Password'),
        phone: optionalPhone10DigitSchema,
        role: enumSchema(ASSIGNABLE_COMPANY_ROLES, 'Role is required', 'Invalid company user role'),
        branchId: optionalMongoIdSchema('branchId'),
    })
    .strict();

export const updateCompanyUserPasswordSchema = z
    .object({
        password: passwordSchema(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH, 'New password'),
    })
    .strict();

export const rbacUsersQuerySchema = z
    .object({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        role: emptyToUndefined(z.enum(Object.values(UserRole) as [string, ...string[]]).optional()),
    })
    .strict();

export const getCompanyUsersQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        role: emptyToUndefined(z.enum(Object.values(UserRole) as [string, ...string[]]).optional()),
        branchId: optionalMongoIdSchema('branchId'),
    })
    .strict();
