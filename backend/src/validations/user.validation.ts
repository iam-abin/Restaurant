import { z } from 'zod';
import { isDisposableEmail } from 'fakeout';
import { SIGNIN_ROLES, SIGNUP_ROLES } from '../constants';
import {
    emailSchema,
    enumSchema,
    mongoIdSchema,
    passwordSchema,
    phone10DigitSchema,
    trimmedString,
} from './common.validation';
import {
    MAX_GOOGLE_CREDENTIAL_LENGTH,
    MAX_NAME_LENGTH,
    MAX_PASSWORD_LENGTH,
    MAX_SESSION_ID_LENGTH,
    MAX_SIGNIN_PASSWORD_LENGTH,
    MIN_NAME_LENGTH,
    MIN_PASSWORD_LENGTH,
    MIN_SESSION_ID_LENGTH,
} from './validation-limits';

export const signinSchema = z
    .object({
        email: emailSchema('Email'),
        password: trimmedString('Password', 1, MAX_SIGNIN_PASSWORD_LENGTH),
        role: enumSchema(SIGNIN_ROLES, 'Role is required', `Role must be one of ${SIGNIN_ROLES.join(', ')}`),
    })
    .strict();

export const signupSchema = z
    .object({
        name: trimmedString('Name', MIN_NAME_LENGTH, MAX_NAME_LENGTH),
        email: emailSchema('Email').refine(
            (email) => !isDisposableEmail(email),
            'Please use a valid email address',
        ),
        phone: phone10DigitSchema,
        password: passwordSchema(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH, 'Password'),
        role: enumSchema(SIGNUP_ROLES, 'Role is required', `Role must be one of ${SIGNUP_ROLES.join(', ')}`),
    })
    .strict();

export const googleAuthSchema = z
    .object({
        credential: trimmedString('Credential', 1, MAX_GOOGLE_CREDENTIAL_LENGTH),
        role: enumSchema(SIGNUP_ROLES, 'Role is required', `Role must be one of ${SIGNUP_ROLES.join(', ')}`),
    })
    .strict();

export const sessionIdParamsSchema = z.object({
    sessionId: trimmedString('sessionId', MIN_SESSION_ID_LENGTH, MAX_SESSION_ID_LENGTH),
});

export const adminSessionUserParamsSchema = z.object({
    userId: mongoIdSchema('userId'),
});

export const adminRevokeSessionParamsSchema = z.object({
    userId: mongoIdSchema('userId'),
    sessionId: trimmedString('sessionId', MIN_SESSION_ID_LENGTH, MAX_SESSION_ID_LENGTH),
});
