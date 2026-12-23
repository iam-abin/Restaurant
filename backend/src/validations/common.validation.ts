import { z } from 'zod';
import { isDisposableEmail } from 'fakeout';
import {
    MAX_PAGINATION_LIMIT,
    MAX_PASSWORD_LENGTH,
    MIN_PAGINATION_VALUE,
    MIN_PASSWORD_LENGTH,
    MONGO_OBJECT_ID_REGEX,
    PERMISSION_NAME_REGEX,
    TEN_DIGIT_PHONE_REGEX,
} from './validation-limits';

const stringError = (requiredMsg: string, invalidTypeMsg: string) => ({
    error: (issue: { input: unknown }) => (issue.input === undefined ? requiredMsg : invalidTypeMsg),
});

export const enumSchema = <T extends readonly [string, ...string[]]>(
    values: T,
    requiredMsg: string,
    invalidMsg: string,
) => z.enum(values, stringError(requiredMsg, invalidMsg));

/**
 * Preprocessor turning empty strings or null into `undefined` so `.optional()` works seamlessly
 * with multipart form inputs and empty query parameters.
 */
export const emptyToUndefined = <T extends z.ZodType>(schema: T) =>
    z.preprocess((val) => {
        if (val === null || val === undefined) return undefined;
        if (typeof val === 'string' && val.trim() === '') return undefined;
        return val;
    }, schema);

export const mongoIdSchema = (fieldName = 'id') =>
    z
        .string(stringError(`'${fieldName}' is required`, `'${fieldName}' must be a string`))
        .trim()
        .min(1, `'${fieldName}' is required`)
        .regex(MONGO_OBJECT_ID_REGEX, `Invalid ID format for '${fieldName}'`);

export const optionalMongoIdSchema = (fieldName = 'id') =>
    emptyToUndefined(
        z
            .string({ error: `'${fieldName}' must be a string` })
            .trim()
            .regex(MONGO_OBJECT_ID_REGEX, `Invalid ID format for '${fieldName}'`)
            .optional(),
    );

export const mongoIdParamsSchema = (fields: string | string[]) => {
    const fieldList = Array.isArray(fields) ? fields : [fields];
    const shape: Record<string, z.ZodType> = {};
    for (const field of fieldList) {
        shape[field] = mongoIdSchema(field);
    }
    return z.object(shape);
};

export const trimmedString = (label: string, minLength: number, maxLength: number) =>
    z
        .string(stringError(`${label} is required`, `${label} must be a string`))
        .trim()
        .min(1, `${label} is required`)
        .min(minLength, `${label} must be at least ${minLength} characters long`)
        .max(maxLength, `${label} must not exceed ${maxLength} characters`);

export const optionalTrimmedString = (label: string, maxLength: number, minLength = 0) =>
    emptyToUndefined(
        z
            .string({ error: `${label} must be a string` })
            .trim()
            .min(minLength, `${label} must be at least ${minLength} characters long`)
            .max(maxLength, `${label} must not exceed ${maxLength} characters`)
            .optional(),
    );

export const emailSchema = (label = 'Email') =>
    z
        .string(stringError(`${label} is required`, `${label} must be a string`))
        .trim()
        .min(1, `${label} is required`)
        .email(`${label} must be valid`)
        .transform((val) => val.toLowerCase());

export const nonDisposableEmailSchema = (label = 'Email') =>
    emailSchema(label).refine((email) => !isDisposableEmail(email), 'Please use a valid email address');

export const passwordSchema = (
    minLength = MIN_PASSWORD_LENGTH,
    maxLength = MAX_PASSWORD_LENGTH,
    label = 'Password',
) =>
    z
        .string(stringError(`${label} is required`, `${label} must be a string`))
        .trim()
        .min(1, `${label} is required`)
        .min(minLength, `${label} must be between ${minLength} and ${maxLength} characters`)
        .max(maxLength, `${label} must be between ${minLength} and ${maxLength} characters`);

export const phone10DigitSchema = z.preprocess(
    (val) => (typeof val === 'number' ? String(val) : typeof val === 'string' ? val.trim() : val),
    z
        .string(stringError('Phone number is required', 'Phone number must be numeric'))
        .min(1, 'Phone number is required')
        .regex(TEN_DIGIT_PHONE_REGEX, 'Phone number must be exactly 10 digits')
        .transform((val) => Number(val)),
);

export const optionalPhone10DigitSchema = z.preprocess(
    (val) => {
        if (val === null || val === undefined) return undefined;
        const str = typeof val === 'number' ? String(val) : typeof val === 'string' ? val.trim() : '';
        return str === '' ? undefined : str;
    },
    z
        .string()
        .regex(TEN_DIGIT_PHONE_REGEX, 'Phone number must be exactly 10 digits')
        .transform((val) => Number(val))
        .optional(),
);

export const coercedNumberInRange = (label: string, min: number, max: number, integerOnly = false) =>
    z.preprocess(
        (val) => {
            if (typeof val === 'string' && val.trim() !== '') return Number(val.trim());
            return val;
        },
        (integerOnly
            ? z
                  .number(stringError(`${label} is required`, `${label} must be a valid integer`))
                  .int(`${label} must be a whole number`)
            : z.number(stringError(`${label} is required`, `${label} must be a valid number`))
        )
            .min(min, `${label} must be between ${min} and ${max}`)
            .max(max, `${label} must be between ${min} and ${max}`),
    );

export const optionalCoercedNumberInRange = (label: string, min: number, max: number, integerOnly = false) =>
    emptyToUndefined(coercedNumberInRange(label, min, max, integerOnly).optional());

export const booleanFromInput = (label: string) =>
    z.preprocess(
        (val) => {
            if (val === 'true') return true;
            if (val === 'false') return false;
            return val;
        },
        z.boolean(stringError(`${label} is required`, `${label} must be a boolean`)),
    );

export const optionalBooleanFromInput = (label: string) =>
    emptyToUndefined(booleanFromInput(label).optional());

export const permissionNameSchema = z
    .string(stringError('permissionName is required', 'permissionName must be a string'))
    .trim()
    .toLowerCase()
    .min(1, 'permissionName is required')
    .regex(
        PERMISSION_NAME_REGEX,
        'permissionName must follow colon-separated format (e.g., resource:action)',
    );

export const paginationQuerySchema = z.object({
    page: emptyToUndefined(
        z.coerce
            .number({ error: 'Page must be a positive integer' })
            .int('Page must be a positive integer')
            .min(MIN_PAGINATION_VALUE, 'Page must be a positive integer')
            .optional(),
    ),
    limit: emptyToUndefined(
        z.coerce
            .number({ error: 'Limit must be a positive integer' })
            .int('Limit must be a positive integer')
            .min(MIN_PAGINATION_VALUE, 'Limit must be a positive integer')
            .max(MAX_PAGINATION_LIMIT, `Limit cannot exceed ${MAX_PAGINATION_LIMIT}`)
            .optional(),
    ),
});

export const strictPaginationQuerySchema = paginationQuerySchema.strict();
