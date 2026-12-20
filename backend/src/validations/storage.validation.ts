import { z } from 'zod';
import { MAX_S3_IMAGE_SIZE_BYTES, S3_UPLOAD_CATEGORIES } from '../constants';
import { enumSchema, trimmedString } from './common.validation';
import {
    MAX_CONTENT_TYPE_LENGTH,
    MAX_FILE_NAME_LENGTH,
    MAX_URL_LENGTH,
    MIN_CONTENT_TYPE_LENGTH,
} from './validation-limits';

export const presignedUploadSchema = z
    .object({
        category: enumSchema(
            S3_UPLOAD_CATEGORIES,
            'Upload category is required',
            `Category must be one of: ${S3_UPLOAD_CATEGORIES.join(', ')}`,
        ),
        fileName: trimmedString('File name', 1, MAX_FILE_NAME_LENGTH),
        contentType: trimmedString('Content type', MIN_CONTENT_TYPE_LENGTH, MAX_CONTENT_TYPE_LENGTH),
        fileSize: z
            .number({ error: 'File size is required' })
            .int('File size must be a whole number of bytes')
            .positive('File size must be greater than 0')
            .max(MAX_S3_IMAGE_SIZE_BYTES, 'File size must not exceed 10 MB'),
    })
    .strict();

export const deleteStorageObjectSchema = z
    .object({
        urlOrKey: trimmedString('File URL or S3 key', MIN_CONTENT_TYPE_LENGTH, MAX_URL_LENGTH),
    })
    .strict();
