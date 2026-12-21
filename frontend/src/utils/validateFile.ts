export const SUPPORTED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;
export const SUPPORTED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const SUPPORTED_IMAGE_FORMATS_LABEL = 'JPG, JPEG, PNG, WEBP';
export const MAX_IMAGE_SIZE_MB = 10;
export const MAX_IMAGE_SIZE_BYTES = MAX_IMAGE_SIZE_MB * 1024 * 1024;
export const IMAGE_ACCEPT_ATTR = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

/**
 * Checks if a file type matches the specified type.
 *
 * @param {File} file - File to be checked.
 * @param {string} startsWith - Starting value of the target file type (e.g., 'image' for  'image/jpeg', 'image/png'
 * , 'video' for 'video/mp4').
 * @returns {boolean} `true` if the file type is valid, `false` otherwise.
 */
export const checkFileType = (file: File, startsWith: string): boolean => {
    return file.type.startsWith(`${startsWith}/`);
};

/**
 * Validates that an image file matches backend constraints (JPG, JPEG, PNG up to 10 MB).
 */
export const validateImageFile = (file: File): { valid: true } | { valid: false; message: string } => {
    if (file.size <= 0) {
        return { valid: false, message: 'Image file cannot be empty.' };
    }

    const dotIndex = file.name.lastIndexOf('.');
    const extension = dotIndex >= 0 ? file.name.slice(dotIndex).toLowerCase() : '';
    const hasAllowedExtension = (SUPPORTED_IMAGE_EXTENSIONS as readonly string[]).includes(extension);
    const hasAllowedMime =
        !file.type || (SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type.toLowerCase());

    if (!hasAllowedExtension || !hasAllowedMime) {
        return {
            valid: false,
            message: `Unsupported format. Please upload ${SUPPORTED_IMAGE_FORMATS_LABEL} images only.`,
        };
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
        return {
            valid: false,
            message: `Image size must be ${MAX_IMAGE_SIZE_MB} MB or smaller.`,
        };
    }

    return { valid: true };
};
