import Redis from 'ioredis';
import { appConfig } from './app-config';
import { REDIS_APP_PREFIX } from '../constants';
import { NodeEnvironment } from '../types';
import { checkNodeEnvironment, winstonLogError } from '../utils';

let hasLoggedRedisError = false;

const redisClient: Redis = new Redis(appConfig.REDIS_URL, {
    keyPrefix: `${REDIS_APP_PREFIX}:`,
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    retryStrategy: (times: number): number => Math.min(times * 1000, 30000),
});

redisClient.on('ready', (): void => {
    hasLoggedRedisError = false;
});

redisClient.on('error', (err: Error): void => {
    if (!hasLoggedRedisError) {
        hasLoggedRedisError = true;
        winstonLogError(err);
    }
});

/**
 * Checks whether the Redis client is currently connected and ready to serve commands.
 */
const isRedisReady = (client: Redis = redisClient): boolean => client.status === 'ready';

/**
 * Connects the shared ioredis client during server startup (skipped in test mode).
 */
const connectRedis = async (): Promise<void> => {
    if (checkNodeEnvironment(NodeEnvironment.TEST)) return;

    try {
        if (redisClient.status === 'wait') {
            await redisClient.connect();
        }
        await redisClient.ping();
        hasLoggedRedisError = false;
        // eslint-disable-next-line no-console
        console.log('🔴 Successfully connected to Redis...');
    } catch (error: unknown) {
        if (!hasLoggedRedisError) {
            hasLoggedRedisError = true;
            winstonLogError(error instanceof Error ? error : new Error(String(error)));
        }
        // eslint-disable-next-line no-console
        console.warn('⚠️ Redis connection failed; falling back to in-memory rate limiting.');
    }
};

/**
 * Gracefully disconnects the shared ioredis client on server shutdown.
 */
const disconnectRedis = async (): Promise<void> => {
    if (
        redisClient.status === 'ready' ||
        redisClient.status === 'connect' ||
        redisClient.status === 'reconnecting'
    ) {
        await redisClient.quit();
    }
};

/**
 * Creates a dedicated ioredis client for BullMQ queues/workers.
 * BullMQ manages its own key prefixing (`prefix` option) and workers require `maxRetriesPerRequest: null`.
 */
const createBullMqConnection = (options: { enableOfflineQueue?: boolean } = {}): Redis => {
    const client = new Redis(appConfig.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
        enableOfflineQueue: options.enableOfflineQueue ?? true,
        retryStrategy: (times: number): number => Math.min(times * 1000, 30000),
    });

    let loggedError = false;
    client.on('ready', (): void => {
        loggedError = false;
    });
    client.on('error', (err: Error): void => {
        if (!loggedError) {
            loggedError = true;
            winstonLogError(err, 'BullMQ Redis connection error');
        }
    });

    return client;
};

export { redisClient, isRedisReady, connectRedis, disconnectRedis, createBullMqConnection };
