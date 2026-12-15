import { z } from 'zod';
import { emailFieldSchema, passwordFieldSchema, phone10DigitFieldSchema, trimmedString } from './common';

export const signUpSchema = z.object({
    name: trimmedString('Name', 1, 50),
    email: emailFieldSchema('Email'),
    phone: phone10DigitFieldSchema,
    password: passwordFieldSchema(4, 50, 'Password'),
});

export const signInSchema = z.object({
    email: emailFieldSchema('Email'),
    password: trimmedString('Password', 1, 100),
});

export const emailSchema = z.object({
    email: emailFieldSchema('Email'),
});

export const resetPasswordSchema = z
    .object({
        password: passwordFieldSchema(4, 50, 'Password'),
        confirmPassword: z.string({ required_error: 'Confirm password is required' }).trim(),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: 'Passwords must match',
        path: ['confirmPassword'],
    });
