import { OtpConfig } from '../types';
export { OTP_LENGTH } from '../validations/validation-limits';

export const ONE_MINUTE: number = 60; // seconds
export const OTP_EXPIRY_SECONDS: number = 5 * ONE_MINUTE; // 5 minutes
export const OTP_EXPIRY_MILLISECONDS: number = OTP_EXPIRY_SECONDS * 1000;
export const DEFAULT_OTP_RESEND_THRESHOLD: number = 60 * 1000; // 1 minute in milliseconds

export const OTP_CONFIG: OtpConfig = {
    digits: true,
    lowerCaseAlphabets: false,
    upperCaseAlphabets: false,
    specialChars: false,
};
