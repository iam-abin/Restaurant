export const STRIPE_CHECKOUT_TTL_SECONDS = 30 * 60;
export const MINIMUM_STRIPE_INR_PAISE = 50;

export const CHECKOUT_LOCK_TTL_MS = 15000;
export const CHECKOUT_LOCK_WAIT_TIMEOUT_MS = 5000;
export const CHECKOUT_LOCK_RETRY_DELAY_MS = 50;

export const RELEASE_LOCK_LUA_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
    return redis.call('DEL', KEYS[1])
end
return 0
`;

export const DEFAULT_WEBHOOK_EVENT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
