import { IAppConfig, NodeEnvironment } from '../../types';

const PORT: number = +process.env.PORT! || 3000;
const FRONTEND_URLS: string[] =
    process.env.FRONTEND_URLS?.split(',')
        .map((url: string) => url.trim())
        .filter(
            (url: string) =>
                url && url !== 'null' && url !== 'undefined' && url !== '' && url !== '[]' && url !== '{}',
        ) || [];

const DEFAULT_FRONTEND_URL: string = FRONTEND_URLS[0] || 'http://localhost:5000';

const appConfig: Readonly<IAppConfig> = Object.freeze({
    PORT,
    SERVER_URL: process.env.SERVER_URL! || `http://localhost:${PORT}`,
    DB_NAME: process.env.DB_NAME!,
    MONGO_URI: process.env.MONGODB_CONNECTION_STRING!,
    REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
    NODE_ENVIRONMENT: (process.env.NODE_ENV as NodeEnvironment) || NodeEnvironment.TEST,
    API_PREFIX: '/api/v1',
    LOG_FILE_PATH: 'logs',
    JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET!,
    JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET!,
    JWT_ACCESS_EXPIRY_TIME: '15m',
    JWT_REFRESH_EXPIRY_TIME: '7d',

    COOKIE_JWT_ACCESS_EXPIRY_TIME: 15 * 60 * 1000, // 15 minutes in milliseconds
    COOKIE_JWT_REFRESH_EXPIRY_TIME: 7 * 24 * 60 * 60 * 1000, // Convert days to milliseconds (7 days)

    FRONTEND_URLS,

    EMAIL_USER: process.env.EMAIL_USER!,
    EMAIL_PASSWORD: process.env.EMAIL_PASSWORD!,

    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY!,
    STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY!,
    STRIPE_WEBHOOK_ENDPOINT_SECRET: process.env.STRIPE_WEBHOOK_ENDPOINT_SECRET!,

    PAYMENT_SUCCESS_URL: `${DEFAULT_FRONTEND_URL}/order/success?session_id={CHECKOUT_SESSION_ID}`,
    PAYMENT_CANCEL_URL: `${DEFAULT_FRONTEND_URL}/cart`,

    SUPER_ADMIN_NAME: process.env.SUPER_ADMIN_NAME || 'Super Admin',
    SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL!,
    SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD!,
    SUPER_ADMIN_PHONE: process.env.SUPER_ADMIN_PHONE || '',

    GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
    GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-2.0-flash',

    QDRANT_URL: process.env.QDRANT_URL || 'http://localhost:6333',
    QDRANT_API_KEY: process.env.QDRANT_API_KEY || '',
    QDRANT_COLLECTION_NAME: process.env.QDRANT_COLLECTION_NAME || 'restro_knowledge_base',

    AWS_REGION: process.env.AWS_REGION || '',
    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID || '',
    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY || '',
    AWS_S3_BUCKET_NAME: process.env.AWS_S3_BUCKET_NAME || '',
    AWS_S3_PUBLIC_BASE_URL: process.env.AWS_S3_PUBLIC_BASE_URL || '',
});

const optionalEnvVariables: string[] = [
    'PORT',
    'FRONTEND_URLS',
    'SERVER_URL',
    'REDIS_URL',
    'SUPER_ADMIN_NAME',
    'SUPER_ADMIN_EMAIL',
    'SUPER_ADMIN_PASSWORD',
    'SUPER_ADMIN_PHONE',
    'GEMINI_API_KEY',
    'GEMINI_MODEL',
    'QDRANT_URL',
    'QDRANT_API_KEY',
    'QDRANT_COLLECTION_NAME',
    'AWS_REGION',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'AWS_S3_BUCKET_NAME',
    'AWS_S3_PUBLIC_BASE_URL',
];

export { appConfig, optionalEnvVariables };
