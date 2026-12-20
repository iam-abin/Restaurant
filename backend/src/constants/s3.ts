export const S3_UPLOAD_CATEGORIES = [
    'menus',
    'restaurants',
    'profiles',
    'blogs',
    'banners',
    'knowledge_base',
] as const;

export type S3UploadCategory = (typeof S3_UPLOAD_CATEGORIES)[number];

export const S3_IMAGE_CATEGORIES = new Set<S3UploadCategory>([
    'menus',
    'restaurants',
    'profiles',
    'blogs',
    'banners',
]);

export const S3_ADMIN_CATEGORIES = new Set<S3UploadCategory>(['menus', 'restaurants']);
export const S3_SUPER_ADMIN_CATEGORIES = new Set<S3UploadCategory>(['blogs', 'banners', 'knowledge_base']);

export const MAX_S3_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_S3_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
export const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
export const ALLOWED_MULTER_IMAGE_FORMATS: readonly string[] = ['.jpg', '.jpeg', '.png'];

export const KNOWLEDGE_DOC_FOLDERS: Record<string, string> = {
    '.pdf': 'documents/pdf',
    '.doc': 'documents/word',
    '.docx': 'documents/word',
    '.csv': 'documents/csv',
    '.txt': 'documents/text',
    '.md': 'documents/text',
    '.markdown': 'documents/text',
};

export const KNOWN_S3_KEY_PREFIXES = ['images/', 'documents/'] as const;
