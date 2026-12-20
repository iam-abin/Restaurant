import { z } from 'zod';
import { MAX_S3_IMAGE_SIZE_BYTES, S3_UPLOAD_CATEGORIES } from '../helpers/s3.helper';
import { enumSchema, trimmedString } from './common.validation';

export const presignedUploadSchema = z
    .object({
        category: enumSchema(
            S3_UPLOAD_CATEGORIES,
            'Upload category is required',
            `Category must be one of: ${S3_UPLOAD_CATEGORIES.join(', ')}`,
        ),
        fileName: trimmedString('File name', 1, 200),
        contentType: trimmedString('Content type', 3, 120),
        fileSize: z
            .number({ error: 'File size is required' })
            .int('File size must be a whole number of bytes')
            .positive('File size must be greater than 0')
            .max(MAX_S3_IMAGE_SIZE_BYTES, 'File size must not exceed 10 MB'),
    })
    .strict();

export const deleteStorageObjectSchema = z
    .object({
        urlOrKey: trimmedString('File URL or S3 key', 3, 2048),
    })
    .strict();
