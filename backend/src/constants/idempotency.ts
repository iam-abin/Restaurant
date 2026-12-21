export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';
export const IDEMPOTENCY_REPLAYED_HEADER = 'Idempotency-Replayed';
export const IDEMPOTENCY_KEY_PATTERN = /^[a-zA-Z0-9_-]{8,128}$/;

export const IDEMPOTENCY_LOCK_TTL_SECONDS = 60;
export const IDEMPOTENCY_RESPONSE_TTL_SECONDS = 24 * 60 * 60;
export const IDEMPOTENCY_MAX_MEMORY_ENTRIES = 5000;

export const IDEMPOTENCY_ACQUIRE_LUA_SCRIPT = `
local existing = redis.call('GET', KEYS[1])
if existing then
    return { 0, existing }
end
redis.call('SET', KEYS[1], ARGV[1], 'EX', tonumber(ARGV[2]))
return { 1, '' }
`;

export const IDEMPOTENCY_COMPARE_AND_SET_LUA_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
    redis.call('SET', KEYS[1], ARGV[2], 'EX', tonumber(ARGV[3]))
    return 1
end
return 0
`;

export const IDEMPOTENCY_COMPARE_AND_DEL_LUA_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
    return redis.call('DEL', KEYS[1])
end
return 0
`;
