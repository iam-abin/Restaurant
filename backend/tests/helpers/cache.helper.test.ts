import 'reflect-metadata';
import {
    buildAuthCacheKey,
    deleteCacheByPattern,
    deleteCacheKeys,
    getCachedJson,
    invalidateAuthUserCache,
    setCachedJson,
} from '../../src/helpers/cache.helper';
import * as redisConfig from '../../src/config/redis';

jest.mock('../../src/config/redis', () => ({
    redisClient: {
        get: jest.fn(),
        set: jest.fn(),
        del: jest.fn(),
        scan: jest.fn(),
    },
    isRedisReady: jest.fn(),
    connectRedis: jest.fn(),
    disconnectRedis: jest.fn(),
    createBullMqConnection: jest.fn(),
}));

describe('Redis cache.helper', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('returns null and skips Redis writes/deletes when Redis is not ready', async () => {
        (redisConfig.isRedisReady as jest.Mock).mockReturnValue(false);

        await expect(getCachedJson('cache:auth:user:u1')).resolves.toBeNull();
        await expect(setCachedJson('cache:auth:user:u1', { name: 'A' }, 60)).resolves.toBeUndefined();
        await expect(deleteCacheKeys('cache:auth:user:u1')).resolves.toBeUndefined();
        await expect(deleteCacheByPattern('cache:rbac:*')).resolves.toBeUndefined();

        expect(redisConfig.redisClient.get).not.toHaveBeenCalled();
        expect(redisConfig.redisClient.set).not.toHaveBeenCalled();
        expect(redisConfig.redisClient.del).not.toHaveBeenCalled();
    });

    test('gets, sets, and deletes JSON cache entries cleanly when Redis is ready', async () => {
        (redisConfig.isRedisReady as jest.Mock).mockReturnValue(true);
        (redisConfig.redisClient.get as jest.Mock).mockResolvedValueOnce(
            JSON.stringify({ name: 'Abin', isBlocked: false }),
        );

        await expect(
            getCachedJson<{ name: string; isBlocked: boolean }>('cache:auth:user:u1'),
        ).resolves.toEqual({
            name: 'Abin',
            isBlocked: false,
        });

        await setCachedJson('cache:auth:user:u1', { name: 'Abin' }, 120);
        expect(redisConfig.redisClient.set).toHaveBeenCalledWith(
            'cache:auth:user:u1',
            JSON.stringify({ name: 'Abin' }),
            'EX',
            120,
        );

        await invalidateAuthUserCache('customer', 'u1');
        expect(redisConfig.redisClient.del).toHaveBeenCalledWith(buildAuthCacheKey('customer', 'u1'));
    });

    test('strips app keyPrefix when scanning and deleting cache keys by pattern', async () => {
        (redisConfig.isRedisReady as jest.Mock).mockReturnValue(true);
        (redisConfig.redisClient.scan as jest.Mock).mockResolvedValueOnce([
            '0',
            ['restro:cache:rbac:role:admin', 'restro:cache:rbac:role:user'],
        ]);

        await deleteCacheByPattern('cache:rbac:role:*');

        expect(redisConfig.redisClient.scan).toHaveBeenCalledWith(
            '0',
            'MATCH',
            'restro:cache:rbac:role:*',
            'COUNT',
            100,
        );
        expect(redisConfig.redisClient.del).toHaveBeenCalledWith(
            'cache:rbac:role:admin',
            'cache:rbac:role:user',
        );
    });

    test('fails open when Redis throws or returns corrupt JSON', async () => {
        (redisConfig.isRedisReady as jest.Mock).mockReturnValue(true);
        (redisConfig.redisClient.get as jest.Mock).mockResolvedValueOnce('{bad-json');
        await expect(getCachedJson('cache:broken')).resolves.toBeNull();

        (redisConfig.redisClient.set as jest.Mock).mockRejectedValueOnce(new Error('Redis down'));
        await expect(setCachedJson('cache:broken', { ok: true }, 60)).resolves.toBeUndefined();
    });
});
