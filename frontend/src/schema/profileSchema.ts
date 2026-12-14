import { z } from 'zod';
import {
    optionalPhone10DigitFieldSchema,
    optionalTrimmedString,
    phone10DigitFieldSchema,
    trimmedString,
} from './common';

export const profileFromSchema = z.object({
    name: trimmedString('Name', 1, 50),
    city: trimmedString('City', 2, 60),
    country: trimmedString('Country', 2, 60),
    address: trimmedString('Address', 1, 50),
    phone: phone10DigitFieldSchema,
    image: optionalTrimmedString('Image', 10_000_000),
});

export const customerAdminSchema = z.object({
    name: trimmedString('Name', 1, 50),
    phone: optionalPhone10DigitFieldSchema,
    isVerified: z.boolean(),
    address: optionalTrimmedString('Address', 150, 1),
    city: optionalTrimmedString('City', 60, 2),
    country: optionalTrimmedString('Country', 60, 2),
});

export type ProfileFormSchema = z.infer<typeof profileFromSchema>;
export type CustomerAdminFormSchema = z.infer<typeof customerAdminSchema>;
