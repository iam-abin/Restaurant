import { z } from 'zod';
import { OTP_LENGTH, trimmedString } from './common';

export const otpSchema = z.object({
    otp: trimmedString('Otp', OTP_LENGTH, OTP_LENGTH),
});
