import { z } from 'zod';
import { UserRole } from '../types';
import {
    emailFieldSchema,
    optionalPhone10DigitFieldSchema,
    passwordFieldSchema,
    trimmedString,
} from './common';

export const createCompanyUserSchema = z.object({
    name: trimmedString('Name', 1, 50),
    email: emailFieldSchema('Email'),
    password: passwordFieldSchema(4, 50, 'Password'),
    phone: optionalPhone10DigitFieldSchema,
    role: z.enum([UserRole.ADMIN, UserRole.BRANCH_ADMIN, UserRole.BRANCH_EXECUTIVE], {
        required_error: 'Role is required',
        invalid_type_error: 'Invalid company user role',
    }),
});

export type CreateCompanyUserFormSchema = z.infer<typeof createCompanyUserSchema>;
