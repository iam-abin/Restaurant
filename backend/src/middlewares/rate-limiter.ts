import { Request } from 'express';
import rateLimit, {
    ClientRateLimitInfo,
    IncrementResponse,
    MemoryStore,
    Options,
    RateLimitRequestHandler,
    Store,
} from 'express-rate-limit';
import Redis from 'ioredis';
import { REDIS_RATE_LIMIT_PREFIX } from '../constants';
import { isRedisReady, redisClient } from '../config/redis';
import { winstonLogError } from '../utils';

const DEFAULT_RATE_LIMIT_WINDOW_MS: number = 15 * 60 * 1000; // 15 minutes
const DEFAULT_RATE_LIMIT_MAX_REQUESTS: number = 100;

const INCREMENT_LUA_SCRIPT = `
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

const DECREMENT_LUA_SCRIPT = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current > 0 then
    return redis.call('DECR', KEYS[1])
end
return 0
`;

/**
 * Hybrid Store for express-rate-limit:
 * - Uses Redis (via ioredis, prefixed with REDIS_APP_PREFIX) for both pre-login (ip) and post-login (userId) keys.
 * - Falls back to in-memory MemoryStore when Redis is down or unavailable.
 */
export class RedisRateLimitStore implements Store {
    public readonly localKeys = false;
    public readonly prefix: string;
    private windowMs: number = DEFAULT_RATE_LIMIT_WINDOW_MS;
    private readonly memoryStore: MemoryStore = new MemoryStore();

    constructor(
        private readonly client: Redis = redisClient,
        prefix: string = `${REDIS_RATE_LIMIT_PREFIX}:`,
    ) {
        this.prefix = prefix;
    }

    public init(options: Options): void {
        this.windowMs = options.windowMs;
        this.memoryStore.init(options);
    }

    public shutdown(): void {
        this.memoryStore.shutdown();
    }

    private getPrefixedKey(key: string): string {
        return `${this.prefix}${key}`;
    }

    private shouldUseRedis(): boolean {
        return isRedisReady(this.client);
    }

    public async get(key: string): Promise<ClientRateLimitInfo | undefined> {
        const prefixedKey = this.getPrefixedKey(key);
        if (!this.shouldUseRedis()) {
            return this.memoryStore.get(prefixedKey);
        }

        try {
            const rawCount = await this.client.get(prefixedKey);
            if (!rawCount) return undefined;

            const totalHits = Number(rawCount);
            const pttl = await this.client.pttl(prefixedKey);
            const resetTime = pttl > 0 ? new Date(Date.now() + pttl) : undefined;
            return { totalHits, resetTime };
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)));
            return this.memoryStore.get(prefixedKey);
        }
    }

    public async increment(key: string): Promise<IncrementResponse> {
        const prefixedKey = this.getPrefixedKey(key);
        if (!this.shouldUseRedis()) {
            return this.memoryStore.increment(prefixedKey);
        }

        try {
            const result = (await this.client.eval(
                INCREMENT_LUA_SCRIPT,
                1,
                prefixedKey,
                this.windowMs.toString(),
            )) as [number | string, number | string];

            const totalHits = Number(result[0]);
            const ttlMs = Math.max(Number(result[1]), 1);
            return {
                totalHits,
                resetTime: new Date(Date.now() + ttlMs),
            };
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)));
            return this.memoryStore.increment(prefixedKey);
        }
    }

    public async decrement(key: string): Promise<void> {
        const prefixedKey = this.getPrefixedKey(key);
        if (!this.shouldUseRedis()) {
            await this.memoryStore.decrement(prefixedKey);
            return;
        }

        try {
            await this.client.eval(DECREMENT_LUA_SCRIPT, 1, prefixedKey);
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)));
            await this.memoryStore.decrement(prefixedKey);
        }
    }

    public async resetKey(key: string): Promise<void> {
        const prefixedKey = this.getPrefixedKey(key);
        await this.memoryStore.resetKey(prefixedKey);

        if (this.shouldUseRedis()) {
            try {
                await this.client.del(prefixedKey);
            } catch (error: unknown) {
                winstonLogError(error instanceof Error ? error : new Error(String(error)));
            }
        }
    }
}

export interface RateLimiterOptions {
    windowMs?: number;
    limit?: number;
    perRoute?: boolean;
    message?: string;
    client?: Redis;
}

const getRouteKey = (req: Request): string => {
    const method = req.method || 'REQ';
    const routePath = req.route?.path === '/' ? '' : (req.route?.path ?? '');
    const fullRoute = `${req.baseUrl || ''}${routePath}` || req.path || 'default';
    return `${method}:${fullRoute}`;
};

/**
 * Configurable rate limiter middleware factory.
 * - Key format in Redis: <REDIS_APP_PREFIX>:rl:<METHOD>:<route>:<user|ip> (or :rl:global:<ip> when perRoute is false).
 * - Authenticated requests (post-login) are rate-limited per userId.
 * - Unauthenticated requests (pre-login) are rate-limited per IP.
 * - Falls back to MemoryStore automatically if Redis is down.
 */
export const rateLimiter = (options: RateLimiterOptions = {}): RateLimitRequestHandler => {
    const windowMs = options.windowMs ?? DEFAULT_RATE_LIMIT_WINDOW_MS;
    const limit = options.limit ?? DEFAULT_RATE_LIMIT_MAX_REQUESTS;
    const perRoute = options.perRoute ?? true;
    const prefix = perRoute ? `${REDIS_RATE_LIMIT_PREFIX}:` : `${REDIS_RATE_LIMIT_PREFIX}:global:`;
    const client = options.client ?? redisClient;
    const message = options.message ?? 'Too many requests, please try again after 15 minutes';

    return rateLimit({
        windowMs,
        limit,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        store: new RedisRateLimitStore(client, prefix),
        keyGenerator: (req: Request): string => {
            const identity = req.currentUser?.userId
                ? `user:${req.currentUser.userId}`
                : `ip:${req.ip || 'unknown'}`;
            return perRoute ? `${getRouteKey(req)}:${identity}` : identity;
        },
        message: {
            code: 429,
            message,
            errors: [{ message }],
        },
    });
};
