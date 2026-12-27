import { z } from 'zod';
import { emailSchema, passwordSchema, trimmedString } from './common.validation';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, RESET_TOKEN_LENGTH } from './validation-limits';

export const forgotPasswordSchema = z
    .object({
        email: emailSchema('Email'),
    })
    .strict();

export const resetPasswordSchema = z
    .object({
        resetToken: trimmedString('Reset token', RESET_TOKEN_LENGTH, RESET_TOKEN_LENGTH),
        password: passwordSchema(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH, 'Password'),
    })
    .strict();

export const verifyTokenSchema = z
    .object({
        resetToken: trimmedString('Reset token', RESET_TOKEN_LENGTH, RESET_TOKEN_LENGTH),
    })
    .strict();
