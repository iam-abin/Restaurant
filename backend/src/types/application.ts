export interface IAppConfig {
    PORT: number;
    DB_NAME: string;
    MONGO_URI: string;
    REDIS_URL: string;
    NODE_ENVIRONMENT: NodeEnvironment;
    API_PREFIX: string;
    LOG_FILE_PATH: string;
    JWT_ACCESS_SECRET: string;
    JWT_REFRESH_SECRET: string;
    JWT_ACCESS_EXPIRY_TIME: string;
    JWT_REFRESH_EXPIRY_TIME: string;

    COOKIE_JWT_ACCESS_EXPIRY_TIME: number;
    COOKIE_JWT_REFRESH_EXPIRY_TIME: number;

    FRONTEND_URLS: string[];
    SERVER_URL: string;

    EMAIL_USER: string;
    EMAIL_PASSWORD: string;

    STRIPE_SECRET_KEY: string;
    STRIPE_PUBLISHABLE_KEY: string;
    STRIPE_WEBHOOK_ENDPOINT_SECRET: string;

    PAYMENT_SUCCESS_URL: string;
    PAYMENT_CANCEL_URL: string;

    SUPER_ADMIN_NAME: string;
    SUPER_ADMIN_EMAIL: string;
    SUPER_ADMIN_PASSWORD: string;
    SUPER_ADMIN_PHONE: string;

    GEMINI_API_KEY: string;
    GEMINI_MODEL: string;

    QDRANT_URL: string;
    QDRANT_API_KEY: string;
    QDRANT_COLLECTION_NAME: string;

    AWS_REGION: string;
    AWS_ACCESS_KEY_ID: string;
    AWS_SECRET_ACCESS_KEY: string;
    AWS_S3_BUCKET_NAME: string;
    AWS_S3_PUBLIC_BASE_URL: string;
}

export type CustomCookieOptions = {
    httpOnly: boolean;
    secure: boolean;
    sameSite: 'strict' | 'lax' | 'none';
    maxAge?: number;
    domain?: string;
    path?: string;
};

export enum NodeEnvironment {
    DEVELOPMENT = 'development',
    TEST = 'test',
    STAGING = 'staging',
    PRODUCTION = 'production',
}
