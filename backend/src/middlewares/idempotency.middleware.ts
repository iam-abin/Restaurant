import { createHash, randomUUID } from 'crypto';
import { NextFunction, Request, RequestHandler, Response } from 'express';
import Redis from 'ioredis';
import { isRedisReady, redisClient } from '../config/redis';
import { REDIS_IDEMPOTENCY_PREFIX } from '../constants';
import { BadRequestError, ConflictError } from '../errors';
import { winstonLogError } from '../utils';

export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';
export const IDEMPOTENCY_REPLAYED_HEADER = 'Idempotency-Replayed';
const IDEMPOTENCY_KEY_PATTERN = /^[a-zA-Z0-9_-]{8,128}$/;
const DEFAULT_LOCK_TTL_SECONDS = 60;
const DEFAULT_RESPONSE_TTL_SECONDS = 24 * 60 * 60;
const MAX_MEMORY_ENTRIES = 5000;

const ACQUIRE_LUA_SCRIPT = `
local existing = redis.call('GET', KEYS[1])
if existing then
    return { 0, existing }
end
redis.call('SET', KEYS[1], ARGV[1], 'EX', tonumber(ARGV[2]))
return { 1, '' }
`;

const COMPARE_AND_SET_LUA_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
    redis.call('SET', KEYS[1], ARGV[2], 'EX', tonumber(ARGV[3]))
    return 1
end
return 0
`;

const COMPARE_AND_DEL_LUA_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
    return redis.call('DEL', KEYS[1])
end
return 0
`;

export interface StoredIdempotencyRecord {
    status: 'in_progress' | 'completed';
    ownerToken: string;
    requestHash: string;
    statusCode?: number;
    body?: unknown;
    expiresAt: number;
}

export interface IdempotencyOptions {
    lockTtlSeconds?: number;
    responseTtlSeconds?: number;
    prefix?: string;
    client?: Redis;
    store?: IdempotencyStore;
}

const sortObjectRecursively = (value: unknown): unknown => {
    if (Array.isArray(value)) {
        return value.map(sortObjectRecursively);
    }
    if (value && typeof value === 'object' && !(value instanceof Date)) {
        const sorted: Record<string, unknown> = {};
        for (const key of Object.keys(value as Record<string, unknown>).sort()) {
            sorted[key] = sortObjectRecursively((value as Record<string, unknown>)[key]);
        }
        return sorted;
    }
    return value;
};

export const hashIdempotencyPayload = (req: Request): string => {
    const canonical = JSON.stringify(
        sortObjectRecursively({
            params: req.params ?? {},
            body: req.body ?? {},
        }),
    );
    return createHash('sha256').update(canonical).digest('hex');
};

/**
 * Hybrid Redis + in-memory store for HTTP idempotency records.
 */
export class IdempotencyStore {
    private readonly memoryStore = new Map<string, StoredIdempotencyRecord>();

    constructor(
        private readonly client: Redis = redisClient,
        private readonly prefix: string = `${REDIS_IDEMPOTENCY_PREFIX}:`,
    ) {}

    private getPrefixedKey(key: string): string {
        return `${this.prefix}${key}`;
    }

    private shouldUseRedis(): boolean {
        return isRedisReady(this.client);
    }

    private pruneExpiredMemoryEntries(): void {
        if (this.memoryStore.size < MAX_MEMORY_ENTRIES) return;
        const now = Date.now();
        for (const [k, entry] of this.memoryStore.entries()) {
            if (entry.expiresAt <= now) {
                this.memoryStore.delete(k);
            }
        }
    }

    private acquireInMemory(
        prefixedKey: string,
        record: StoredIdempotencyRecord,
    ): { acquired: true; rawRecord: string } | { acquired: false; existing: StoredIdempotencyRecord } {
        const now = Date.now();
        const existing = this.memoryStore.get(prefixedKey);
        if (existing && existing.expiresAt > now) {
            return { acquired: false, existing };
        }
        if (existing) {
            this.memoryStore.delete(prefixedKey);
        }
        this.pruneExpiredMemoryEntries();
        this.memoryStore.set(prefixedKey, record);
        return { acquired: true, rawRecord: JSON.stringify(record) };
    }

    public async acquire(
        key: string,
        ownerToken: string,
        requestHash: string,
        lockTtlSeconds: number,
    ): Promise<
        { acquired: true; rawRecord: string } | { acquired: false; existing: StoredIdempotencyRecord }
    > {
        const prefixedKey = this.getPrefixedKey(key);
        const record: StoredIdempotencyRecord = {
            status: 'in_progress',
            ownerToken,
            requestHash,
            expiresAt: Date.now() + lockTtlSeconds * 1000,
        };
        const rawRecord = JSON.stringify(record);

        if (!this.shouldUseRedis()) {
            return this.acquireInMemory(prefixedKey, record);
        }

        try {
            const result = (await this.client.eval(
                ACQUIRE_LUA_SCRIPT,
                1,
                prefixedKey,
                rawRecord,
                lockTtlSeconds.toString(),
            )) as [number | string, string];

            if (Number(result[0]) === 1) {
                return { acquired: true, rawRecord };
            }

            const existing = JSON.parse(result[1]) as StoredIdempotencyRecord;
            return { acquired: false, existing };
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)));
            return this.acquireInMemory(prefixedKey, record);
        }
    }

    public async complete(
        key: string,
        expectedRawRecord: string,
        ownerToken: string,
        requestHash: string,
        statusCode: number,
        body: unknown,
        responseTtlSeconds: number,
    ): Promise<void> {
        const prefixedKey = this.getPrefixedKey(key);
        const completedRecord: StoredIdempotencyRecord = {
            status: 'completed',
            ownerToken,
            requestHash,
            statusCode,
            body,
            expiresAt: Date.now() + responseTtlSeconds * 1000,
        };

        const memEntry = this.memoryStore.get(prefixedKey);
        if (memEntry && memEntry.status === 'in_progress' && memEntry.ownerToken === ownerToken) {
            this.memoryStore.set(prefixedKey, completedRecord);
        }

        if (!this.shouldUseRedis()) return;

        try {
            await this.client.eval(
                COMPARE_AND_SET_LUA_SCRIPT,
                1,
                prefixedKey,
                expectedRawRecord,
                JSON.stringify(completedRecord),
                responseTtlSeconds.toString(),
            );
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)));
        }
    }

    public async release(key: string, expectedRawRecord: string, ownerToken: string): Promise<void> {
        const prefixedKey = this.getPrefixedKey(key);
        const memEntry = this.memoryStore.get(prefixedKey);
        if (memEntry && memEntry.status === 'in_progress' && memEntry.ownerToken === ownerToken) {
            this.memoryStore.delete(prefixedKey);
        }

        if (!this.shouldUseRedis()) return;

        try {
            await this.client.eval(COMPARE_AND_DEL_LUA_SCRIPT, 1, prefixedKey, expectedRawRecord);
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)));
        }
    }
}

const buildStorageKey = (req: Request, rawKey: string): string => {
    const actorId = req.currentUser?.userId || req.ip || 'anonymous';
    const routePath = `${req.baseUrl || ''}${req.route?.path ?? req.path ?? ''}` || req.originalUrl;
    return `${req.method}:${routePath}:${actorId}:${rawKey}`;
};

/**
 * Middleware that enforces HTTP idempotency when an `Idempotency-Key` header is provided.
 * - Rejects malformed keys (400) and payload mismatches or concurrent duplicate flights (409).
 * - Replays stored 2xx JSON responses for retried requests and releases locks on error responses.
 */
export const idempotencyMiddleware = (options: IdempotencyOptions = {}): RequestHandler => {
    const lockTtlSeconds = options.lockTtlSeconds ?? DEFAULT_LOCK_TTL_SECONDS;
    const responseTtlSeconds = options.responseTtlSeconds ?? DEFAULT_RESPONSE_TTL_SECONDS;
    const store =
        options.store ??
        new IdempotencyStore(options.client ?? redisClient, options.prefix ?? `${REDIS_IDEMPOTENCY_PREFIX}:`);

    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        const rawHeader = req.get(IDEMPOTENCY_KEY_HEADER);
        if (rawHeader === undefined) {
            next();
            return;
        }

        const idempotencyKey = rawHeader.trim();
        if (!IDEMPOTENCY_KEY_PATTERN.test(idempotencyKey)) {
            throw new BadRequestError(
                'Invalid Idempotency-Key header. Use 8-128 alphanumeric, underscore, or hyphen characters.',
            );
        }

        const storageKey = buildStorageKey(req, idempotencyKey);
        const requestHash = hashIdempotencyPayload(req);
        const ownerToken = randomUUID();

        const acquireResult = await store.acquire(storageKey, ownerToken, requestHash, lockTtlSeconds);
        if (!acquireResult.acquired) {
            const { existing } = acquireResult;
            if (existing.requestHash !== requestHash) {
                throw new ConflictError('Idempotency-Key cannot be reused with a different request payload');
            }
            if (existing.status === 'in_progress') {
                throw new ConflictError(
                    'A request with this Idempotency-Key is already in progress. Please retry shortly.',
                );
            }
            res.setHeader(IDEMPOTENCY_REPLAYED_HEADER, 'true');
            res.status(existing.statusCode ?? 200).json(existing.body);
            return;
        }

        const expectedRawRecord = acquireResult.rawRecord;
        const originalJson = res.json.bind(res);
        const originalSend = res.send.bind(res);
        let handled = false;

        const finalizeResponse = (
            sendFn: (payload?: unknown) => Response,
            payload?: unknown,
            isJsonResponse: boolean = false,
        ): Response => {
            if (handled) {
                return sendFn(payload);
            }
            handled = true;

            const isSuccess = res.statusCode >= 200 && res.statusCode < 300;
            const persistPromise =
                isSuccess && isJsonResponse
                    ? store.complete(
                          storageKey,
                          expectedRawRecord,
                          ownerToken,
                          requestHash,
                          res.statusCode,
                          payload,
                          responseTtlSeconds,
                      )
                    : store.release(storageKey, expectedRawRecord, ownerToken);

            void persistPromise
                .catch((err: unknown) => {
                    winstonLogError(err instanceof Error ? err : new Error(String(err)));
                })
                .finally(() => {
                    sendFn(payload);
                });

            return res;
        };

        res.json = ((body?: unknown): Response =>
            finalizeResponse(originalJson, body, true)) as Response['json'];
        res.send = ((body?: unknown): Response =>
            finalizeResponse(originalSend, body, false)) as Response['send'];

        res.on('close', () => {
            if (!handled) {
                handled = true;
                void store.release(storageKey, expectedRawRecord, ownerToken);
            }
        });

        next();
    };
};
