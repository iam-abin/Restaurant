import { randomUUID } from 'crypto';
import Redis from 'ioredis';
import { isRedisReady, redisClient } from '../config/redis';
import {
    CHECKOUT_LOCK_RETRY_DELAY_MS,
    CHECKOUT_LOCK_TTL_MS,
    CHECKOUT_LOCK_WAIT_TIMEOUT_MS,
    REDIS_CHECKOUT_LOCK_PREFIX,
    RELEASE_LOCK_LUA_SCRIPT,
} from '../constants';
import { ConflictError } from '../errors';
import { winstonLogError } from '../utils';

const inProcessLocks = new Map<string, Promise<void>>();

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const runWithInProcessMutex = async <T>(lockKey: string, fn: () => Promise<T>): Promise<T> => {
    const previous = inProcessLocks.get(lockKey) ?? Promise.resolve();
    let releaseCurrent!: () => void;
    const current = new Promise<void>((resolve) => {
        releaseCurrent = resolve;
    });

    const chained = previous.then(() => current);
    inProcessLocks.set(lockKey, chained);

    await previous;
    try {
        return await fn();
    } finally {
        releaseCurrent();
        if (inProcessLocks.get(lockKey) === chained) {
            inProcessLocks.delete(lockKey);
        }
    }
};

export interface CheckoutLockOptions {
    ttlMs?: number;
    waitTimeoutMs?: number;
    client?: Redis;
}

/**
 * Serializes concurrent checkout operations for the same `(userId, restaurantId)` key.
 * Uses an in-process promise mutex combined with a Redis distributed lock when Redis is ready.
 */
export const withCheckoutLock = async <T>(
    lockKey: string,
    fn: () => Promise<T>,
    options: CheckoutLockOptions = {},
): Promise<T> => {
    const ttlMs = options.ttlMs ?? CHECKOUT_LOCK_TTL_MS;
    const waitTimeoutMs = options.waitTimeoutMs ?? CHECKOUT_LOCK_WAIT_TIMEOUT_MS;
    const client = options.client ?? redisClient;

    return runWithInProcessMutex(lockKey, async () => {
        if (!isRedisReady(client)) {
            return await fn();
        }

        const redisKey = `${REDIS_CHECKOUT_LOCK_PREFIX}:${lockKey}`;
        const ownerToken = randomUUID();
        const deadline = Date.now() + waitTimeoutMs;
        let acquired = false;

        try {
            while (Date.now() <= deadline) {
                const res = await client.set(redisKey, ownerToken, 'PX', ttlMs, 'NX');
                if (res === 'OK') {
                    acquired = true;
                    break;
                }
                await sleep(CHECKOUT_LOCK_RETRY_DELAY_MS);
            }
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)));
            // Fall back to the in-process mutex if Redis errors during lock acquisition
            return await fn();
        }

        if (!acquired) {
            throw new ConflictError(
                'Checkout is already in progress for this order. Please try again shortly.',
            );
        }

        try {
            return await fn();
        } finally {
            try {
                await client.eval(RELEASE_LOCK_LUA_SCRIPT, 1, redisKey, ownerToken);
            } catch (error: unknown) {
                winstonLogError(error instanceof Error ? error : new Error(String(error)));
            }
        }
    });
};
