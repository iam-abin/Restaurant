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

export const updateCompanyUserPasswordSchema = z
    .object({
        password: passwordFieldSchema(4, 50, 'New password'),
        confirmPassword: z.string({ required_error: 'Confirm password is required' }).trim(),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: 'Passwords must match',
        path: ['confirmPassword'],
    });

export type CreateCompanyUserFormSchema = z.infer<typeof createCompanyUserSchema>;
export type UpdateCompanyUserPasswordFormSchema = z.infer<typeof updateCompanyUserPasswordSchema>;
