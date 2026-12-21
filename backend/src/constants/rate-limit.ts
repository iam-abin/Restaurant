export const DEFAULT_RATE_LIMIT_WINDOW_MS: number = 15 * 60 * 1000; // 15 minutes
export const DEFAULT_RATE_LIMIT_MAX_REQUESTS: number = 100;

export const RATE_LIMIT_INCREMENT_LUA_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
    redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local pttl = redis.call('PTTL', KEYS[1])
if pttl < 0 then
    redis.call('PEXPIRE', KEYS[1], ARGV[1])
    pttl = tonumber(ARGV[1])
end
return { current, pttl }
`;

export const RATE_LIMIT_DECREMENT_LUA_SCRIPT = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current > 0 then
    return redis.call('DECR', KEYS[1])
end
return 0
`;
