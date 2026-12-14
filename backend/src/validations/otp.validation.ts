import { z } from 'zod';
import { mongoIdSchema, trimmedString } from './common.validation';

const OTP_LENGTH = 6;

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
