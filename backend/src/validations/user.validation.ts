import { z } from 'zod';
import { isDisposableEmail } from 'fakeout';
import { UserRole } from '../types';
import {
    emailSchema,
    enumSchema,
    mongoIdSchema,
    passwordSchema,
    phone10DigitSchema,
    trimmedString,
} from './common.validation';

const SIGNIN_ROLES = ['branch', ...Object.values(UserRole)] as const;
const SIGNUP_ROLES = [UserRole.USER] as const;

export const signinSchema = z
    .object({
        email: emailSchema('Email'),
        password: trimmedString('Password', 1, 100),
        role: enumSchema(SIGNIN_ROLES, 'Role is required', `Role must be one of ${SIGNIN_ROLES.join(', ')}`),
    })
    .strict();

export const signupSchema = z
    .object({
        name: trimmedString('Name', 1, 50),
        email: emailSchema('Email').refine(
            (email) => !isDisposableEmail(email),
            'Please use a valid email address',
        ),
        phone: phone10DigitSchema,
        password: passwordSchema(4, 50, 'Password'),
        role: enumSchema(SIGNUP_ROLES, 'Role is required', `Role must be one of ${SIGNUP_ROLES.join(', ')}`),
    })
    .strict();

export const googleAuthSchema = z
    .object({
        credential: trimmedString('Credential', 1, 4096),
        role: enumSchema(SIGNUP_ROLES, 'Role is required', `Role must be one of ${SIGNUP_ROLES.join(', ')}`),
    })
    .strict();

export const sessionIdParamsSchema = z.object({
    sessionId: trimmedString('sessionId', 8, 128),
});

export const adminSessionUserParamsSchema = z.object({
    userId: mongoIdSchema('userId'),
});

export const adminRevokeSessionParamsSchema = z.object({
    userId: mongoIdSchema('userId'),
    sessionId: trimmedString('sessionId', 8, 128),
});
