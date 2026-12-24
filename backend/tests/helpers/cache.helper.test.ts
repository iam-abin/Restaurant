import 'reflect-metadata';
import {
    CACHE_GLOBAL_VERSION_KEY,
    INCREMENT_CACHE_VERSION_LUA_SCRIPT,
    RELEASE_CACHE_LOCK_LUA_SCRIPT,
    SET_CACHE_IF_VERSION_MATCHES_LUA_SCRIPT,
} from '../../src/constants';
import {
    buildAuthCacheKey,
    deleteCacheByPattern,
    deleteCacheKeys,
    getCachedJson,
    getOrSetCachedJson,
    invalidateAuthUserCache,
    setCachedJson,
} from '../../src/helpers/cache.helper';
import * as redisConfig from '../../src/config/redis';

jest.mock('../../src/config/redis', () => ({
    redisClient: {
        get: jest.fn(),
        mget: jest.fn(),
        set: jest.fn(),
        del: jest.fn(),
        incr: jest.fn(),
        scan: jest.fn(),
        eval: jest.fn(),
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

    test('uses distributed Redis NX lock so concurrent cluster workers share one DB fetch', async () => {
        (redisConfig.isRedisReady as jest.Mock).mockReturnValue(true);
        (redisConfig.redisClient.mget as jest.Mock).mockResolvedValue(['1', '3']);
        (redisConfig.redisClient.eval as jest.Mock).mockResolvedValue(1);

        let storedJson: string | null = null;
        (redisConfig.redisClient.get as jest.Mock).mockImplementation(async () => storedJson);

        let lockHeld = false;
        (redisConfig.redisClient.set as jest.Mock).mockImplementation(
            async (_key: string, _val: string, _px: string, _ttl: number, nx?: string) => {
                if (nx === 'NX') {
                    if (lockHeld) return null;
                    lockHeld = true;
                    return 'OK';
                }
                return 'OK';
            },
        );

        let resolveDb!: (val: { count: number }) => void;
        const fetcher = jest.fn(
            () =>
                new Promise<{ count: number }>((resolve) => {
                    resolveDb = resolve;
                }),
        );

        const worker1 = getOrSetCachedJson('cache:concurrent:key', 120, fetcher);
        const worker2 = getOrSetCachedJson('cache:concurrent:key', 120, fetcher);

        await new Promise((r) => setTimeout(r, 15));
        expect(fetcher).toHaveBeenCalledTimes(1);

        storedJson = JSON.stringify({ count: 42 });
        resolveDb({ count: 42 });

        await expect(Promise.all([worker1, worker2])).resolves.toEqual([{ count: 42 }, { count: 42 }]);
        expect(redisConfig.redisClient.eval).toHaveBeenCalledWith(
            SET_CACHE_IF_VERSION_MATCHES_LUA_SCRIPT,
            3,
            'cache:concurrent:key',
            CACHE_GLOBAL_VERSION_KEY,
            'cache:version:key:cache:concurrent:key',
            JSON.stringify({ count: 42 }),
            expect.any(String),
            '1',
            '3',
        );
        expect(redisConfig.redisClient.eval).toHaveBeenCalledWith(
            RELEASE_CACHE_LOCK_LUA_SCRIPT,
            1,
            'cache:lock:cache:concurrent:key',
            expect.any(String),
        );
    });

    test('increments distributed Redis versions on key and pattern invalidations for atomic stale-write guard', async () => {
        (redisConfig.isRedisReady as jest.Mock).mockReturnValue(true);
        (redisConfig.redisClient.eval as jest.Mock).mockResolvedValue(1);
        (redisConfig.redisClient.del as jest.Mock).mockResolvedValue(1);
        (redisConfig.redisClient.incr as jest.Mock).mockResolvedValue(2);
        (redisConfig.redisClient.scan as jest.Mock).mockResolvedValueOnce(['0', []]);

        await deleteCacheKeys('cache:race:key');
        expect(redisConfig.redisClient.eval).toHaveBeenCalledWith(
            INCREMENT_CACHE_VERSION_LUA_SCRIPT,
            1,
            'cache:version:key:cache:race:key',
            '3600',
        );
        expect(redisConfig.redisClient.del).toHaveBeenCalledWith('cache:race:key');

        await deleteCacheByPattern('cache:catalog:*');
        expect(redisConfig.redisClient.incr).toHaveBeenCalledWith(CACHE_GLOBAL_VERSION_KEY);
    });
});
