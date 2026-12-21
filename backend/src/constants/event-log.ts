export const EVENT_LOG_RETENTION_DAYS = 7;
export const EVENT_LOG_RETENTION_SECONDS = EVENT_LOG_RETENTION_DAYS * 24 * 60 * 60;

export const EVENT_LOG_SENSITIVE_KEYS = new Set([
    'password',
    'newPassword',
    'confirmPassword',
    'token',
    'jwtAccessToken',
    'jwtRefreshToken',
    'resetToken',
    'otp',
    'secret',
    'apiKey',
    'encryptedApiKey',
    'geminiApiKey',
    'image',
    'imageBase64',
    'credential',
]);
