import { z } from 'zod';
import { emailSchema, mongoIdSchema, passwordSchema, trimmedString } from './common.validation';

const RESET_TOKEN_LENGTH = 80;

export const forgotPasswordSchema = z
    .object({
        email: emailSchema('Email'),
    })
    .strict();

export const resetPasswordSchema = z
    .object({
        userId: mongoIdSchema('userId'),
        password: passwordSchema(4, 50, 'Password'),
    })
    .strict();

export const verifyTokenSchema = z
    .object({
        resetToken: trimmedString('Reset token', RESET_TOKEN_LENGTH, RESET_TOKEN_LENGTH),
    })
    .strict();
