export const APPLICATION_NAME: string = 'RestaurantApp';
export const REDIS_APP_PREFIX: string = 'restro';
export const REDIS_RATE_LIMIT_PREFIX: string = 'rl';
export const REDIS_SESSION_PREFIX: string = 'session';
export const REDIS_IDEMPOTENCY_PREFIX: string = 'idem';
export const REDIS_CHECKOUT_LOCK_PREFIX: string = 'lock:checkout';
export const REDIS_QUEUE_PREFIX: string = `${REDIS_APP_PREFIX}:bull`;
export const MAX_ACTIVE_SESSIONS_PER_USER: number = 2;
