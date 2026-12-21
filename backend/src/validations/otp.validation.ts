import { z } from 'zod';
import { mongoIdSchema, trimmedString } from './common.validation';
import { OTP_LENGTH } from './validation-limits';

export const verifyOtpSchema = z
    .object({
        otp: trimmedString('Otp', OTP_LENGTH, OTP_LENGTH),
        userId: mongoIdSchema('userId'),
    })
    .strict();

export const resendOtpSchema = z
    .object({
        userId: mongoIdSchema('userId'),
    })
    .strict();
