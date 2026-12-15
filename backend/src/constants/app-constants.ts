export const APPLICATION_NAME: string = 'RestaurantApp';
export const REDIS_APP_PREFIX: string = 'restro';
export const REDIS_RATE_LIMIT_PREFIX: string = 'rl';
export const REDIS_SESSION_PREFIX: string = 'session';
export const REDIS_QUEUE_PREFIX: string = `${REDIS_APP_PREFIX}:bull`;
export const SIGNUP_EMAIL_QUEUE_NAME: string = 'signup-email';
export const SIGNUP_SUCCESS_EMAIL_JOB: string = 'signup-success-email';
export const MAX_ACTIVE_SESSIONS_PER_USER: number = 2;
