import { z } from 'zod';
import { validateImageFile } from '../utils/validateFile';

export const MONGO_OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
export const TEN_DIGIT_PHONE_REGEX = /^\d{10}$/;

export const MAX_PRICE = 100000;
export const MIN_DELIVERY_TIME = 1;
export const MAX_DELIVERY_TIME = 300;
export const OTP_LENGTH = 6;

const emptyToUndefined = <T extends z.ZodTypeAny>(schema: T) =>
    z.preprocess((val) => {
        if (val === null || val === undefined) return undefined;
        if (typeof val === 'string' && val.trim() === '') return undefined;
        return val;
    }, schema);

export const trimmedString = (label: string, minLength: number, maxLength: number) =>
    z
        .string({
            required_error: `${label} is required`,
            invalid_type_error: `${label} must be a string`,
        })
        .trim()
        .min(1, `${label} is required`)
        .min(minLength, `${label} must be at least ${minLength} characters long`)
        .max(maxLength, `${label} must not exceed ${maxLength} characters`);

export const optionalTrimmedString = (label: string, maxLength: number, minLength = 0) => {
    const base = z
        .string({ invalid_type_error: `${label} must be a string` })
        .trim()
        .max(maxLength, `${label} must not exceed ${maxLength} characters`);
    const constrained =
        minLength > 0 ? base.min(minLength, `${label} must be at least ${minLength} characters long`) : base;
    return emptyToUndefined(constrained.optional());
};

export const emailFieldSchema = (label = 'Email') =>
    z
        .string({
            required_error: `${label} is required`,
            invalid_type_error: `${label} must be a string`,
        })
        .trim()
        .min(1, `${label} is required`)
        .email(`${label} must be valid`)
        .transform((val) => val.toLowerCase());

export const passwordFieldSchema = (minLength = 4, maxLength = 50, label = 'Password') =>
    z
        .string({
            required_error: `${label} is required`,
            invalid_type_error: `${label} must be a string`,
        })
        .trim()
        .min(1, `${label} is required`)
        .min(minLength, `${label} must be between ${minLength} and ${maxLength} characters`)
        .max(maxLength, `${label} must be between ${minLength} and ${maxLength} characters`);

export const phone10DigitFieldSchema = z.preprocess(
    (val) => (typeof val === 'number' ? String(val) : typeof val === 'string' ? val.trim() : val),
    z
        .string({
            required_error: 'Phone number is required',
            invalid_type_error: 'Phone number must be numeric',
        })
        .min(1, 'Phone number is required')
        .regex(TEN_DIGIT_PHONE_REGEX, 'Phone number must be exactly 10 digits'),
);

export const optionalPhone10DigitFieldSchema = z.preprocess((val) => {
    if (val === null || val === undefined) return undefined;
    const str = typeof val === 'number' ? String(val) : typeof val === 'string' ? val.trim() : '';
    return str === '' ? undefined : str;
}, z.string().regex(TEN_DIGIT_PHONE_REGEX, 'Phone number must be exactly 10 digits').optional());

export const optionalMongoIdFieldSchema = (fieldName = 'id') =>
    emptyToUndefined(
        z
            .string({ invalid_type_error: `'${fieldName}' must be a string` })
            .trim()
            .regex(MONGO_OBJECT_ID_REGEX, `Invalid ID format for '${fieldName}'`)
            .optional(),
    );

export const coercedNumberInRange = (label: string, min: number, max: number, integerOnly = false) =>
    z.preprocess(
        (val) => {
            if (val === '' || val === null || val === undefined) return undefined;
            if (typeof val === 'string') return Number(val.trim());
            return val;
        },
        (integerOnly
            ? z
                  .number({
                      required_error: `${label} is required`,
                      invalid_type_error: `${label} must be a valid integer`,
                  })
                  .int(`${label} must be a whole number`)
            : z.number({
                  required_error: `${label} is required`,
                  invalid_type_error: `${label} must be a valid number`,
              })
        )
            .refine((n) => !Number.isNaN(n), `${label} must be a valid number`)
            .refine((n) => n >= min && n <= max, `${label} must be between ${min} and ${max}`),
    );

export const optionalCoercedNumberInRange = (label: string, min: number, max: number, integerOnly = false) =>
    emptyToUndefined(coercedNumberInRange(label, min, max, integerOnly).optional());

export const optionalImageFileSchema = z
    .instanceof(File)
    .superRefine((file, ctx) => {
        const result = validateImageFile(file);
        if (!result.valid) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: result.message,
            });
        }
    })
    .optional();

export const extractZodFieldErrors = <K extends string = string>(
    error: z.ZodError,
): Partial<Record<K, string>> => {
    const fieldErrors: Partial<Record<K, string>> = {};
    for (const issue of error.issues) {
        const key = issue.path[0];
        if (typeof key === 'string' && !fieldErrors[key as K]) {
            fieldErrors[key as K] = issue.message;
        }
    }
    return fieldErrors;
};

export const validateWithSchema = <TOutput, TInput = unknown>(
    schema: z.ZodType<TOutput, z.ZodTypeDef, TInput>,
    data: unknown,
): { success: true; data: TOutput } | { success: false; errors: Partial<Record<string, string>> } => {
    const parsed = schema.safeParse(data);
    if (parsed.success) {
        return { success: true, data: parsed.data };
    }
    return { success: false, errors: extractZodFieldErrors(parsed.error) };
};
