import { createHash, randomUUID } from 'crypto';
import { isRedisReady, redisClient } from '../config/redis';
import {
    CACHE_AUTH_COMPANY_PREFIX,
    CACHE_AUTH_USER_PREFIX,
    CACHE_CATALOG_PREFIX,
    CACHE_CATEGORY_TREE_KEY,
    CACHE_CUISINES_ALL_KEY,
    CACHE_DASHBOARD_ADMIN_PREFIX,
    CACHE_DASHBOARD_BRANCH_PREFIX,
    CACHE_GLOBAL_VERSION_KEY,
    CACHE_KEY_VERSION_PREFIX,
    CACHE_LANDING_SHOWCASE_KEY,
    CACHE_LOCK_PREFIX,
    CACHE_RBAC_ROLE_PREFIX,
    CACHE_RBAC_USER_PREFIX,
    CACHE_RESTAURANT_DETAIL_PREFIX,
    CACHE_RESTAURANT_LIST_PREFIX,
    CACHE_SCAN_COUNT,
    CACHE_SETTINGS_BRANCH_PREFIX,
    CACHE_STAMPEDE_LOCK_TTL_MS,
    CACHE_STAMPEDE_WAIT_MS,
    CACHE_STAMPEDE_WAIT_RETRIES,
    CACHE_TTL_JITTER_RATIO,
    CACHE_VERSION_TTL_SECONDS,
    INCREMENT_CACHE_VERSION_LUA_SCRIPT,
    REDIS_APP_PREFIX,
    RELEASE_CACHE_LOCK_LUA_SCRIPT,
    SET_CACHE_IF_VERSION_MATCHES_LUA_SCRIPT,
} from '../constants';
import { AuthSubjectType } from '../types';

const sleepMs = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const buildKeyVersionRedisKey = (key: string): string => `${CACHE_KEY_VERSION_PREFIX}:${key}`;

const applyTtlJitter = (ttlSeconds: number): number => {
    if (ttlSeconds <= 10) return ttlSeconds;
    const maxDelta = Math.max(1, Math.floor(ttlSeconds * CACHE_TTL_JITTER_RATIO));
    const offset = Math.floor(Math.random() * (maxDelta * 2 + 1)) - maxDelta;
    return Math.max(1, ttlSeconds + offset);
};

/** Safely reads and parses a JSON cache entry from Redis; returns null on miss or failure. */
export const getCachedJson = async <T>(key: string): Promise<T | null> => {
    if (!key || !isRedisReady(redisClient)) return null;
    try {
        const raw = await redisClient.get(key);
        if (!raw) return null;
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
};

/** Safely writes a JSON cache entry to Redis with a TTL in seconds; no-ops if Redis is offline. */
export const setCachedJson = async <T>(key: string, value: T, ttlSeconds: number): Promise<void> => {
    if (!key || ttlSeconds <= 0 || !isRedisReady(redisClient)) return;
    try {
        await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
        // Ignore Redis write failures so primary DB flow never breaks.
    }
};

const tryAcquireCacheLock = async (lockKey: string, lockToken: string): Promise<boolean> => {
    if (!isRedisReady(redisClient)) return false;
    try {
        const result = await redisClient.set(lockKey, lockToken, 'PX', CACHE_STAMPEDE_LOCK_TTL_MS, 'NX');
        return result === 'OK';
    } catch {
        return false;
    }
};

const releaseCacheLock = async (lockKey: string, lockToken: string): Promise<void> => {
    if (!isRedisReady(redisClient)) return;
    try {
        await redisClient.eval(RELEASE_CACHE_LOCK_LUA_SCRIPT, 1, lockKey, lockToken);
    } catch {
        // Ignore lock release failures; TTL acts as safety expiry.
    }
};

const readCacheVersions = async (key: string): Promise<[string, string]> => {
    if (!isRedisReady(redisClient)) return ['0', '0'];
    try {
        const [globalVersion, keyVersion] = await redisClient.mget(
            CACHE_GLOBAL_VERSION_KEY,
            buildKeyVersionRedisKey(key),
        );
        return [globalVersion ?? '0', keyVersion ?? '0'];
    } catch {
        return ['0', '0'];
    }
};

const setCachedJsonIfVersionMatches = async <T>(
    key: string,
    value: T,
    ttlSeconds: number,
    expectedVersions: [string, string],
): Promise<void> => {
    if (!key || ttlSeconds <= 0 || !isRedisReady(redisClient)) return;
    try {
        await redisClient.eval(
            SET_CACHE_IF_VERSION_MATCHES_LUA_SCRIPT,
            3,
            key,
            CACHE_GLOBAL_VERSION_KEY,
            buildKeyVersionRedisKey(key),
            JSON.stringify(value),
            String(ttlSeconds),
            expectedVersions[0],
            expectedVersions[1],
        );
    } catch {
        // Ignore Redis write failures so primary DB flow never breaks.
    }
};

const waitForPeerCacheFill = async <T>(key: string, startVersions: [string, string]): Promise<T | null> => {
    for (let attempt = 0; attempt < CACHE_STAMPEDE_WAIT_RETRIES; attempt += 1) {
        await sleepMs(CACHE_STAMPEDE_WAIT_MS);
        const [currentGlobalVersion, currentKeyVersion] = await readCacheVersions(key);
        if (currentGlobalVersion !== startVersions[0] || currentKeyVersion !== startVersions[1]) {
            return null;
        }
        const populated = await getCachedJson<T>(key);
        if (populated !== null) {
            return populated;
        }
    }
    return null;
};

/**
 * Stateless distributed stampede-safe cache-aside helper (safe for Node cluster mode):
 * 1. Fast Redis GET check
 * 2. Distributed Redis NX lock (`CACHE_LOCK_PREFIX`) so concurrent cluster workers wait instead of hitting DB
 * 3. Jittered TTL + atomic Redis Lua version check to prevent stale writes after mutations
 */
export const getOrSetCachedJson = async <T>(
    key: string,
    ttlSeconds: number,
    fetcher: () => Promise<T>,
    options?: { shouldCache?: (value: T) => boolean },
): Promise<T> => {
    if (!key) return fetcher();

    const cached = await getCachedJson<T>(key);
    if (cached !== null) return cached;

    if (!isRedisReady(redisClient)) {
        return fetcher();
    }

    const startVersions = await readCacheVersions(key);
    const lockKey = `${CACHE_LOCK_PREFIX}:${key}`;
    const lockToken = randomUUID();
    const acquired = await tryAcquireCacheLock(lockKey, lockToken);

    try {
        if (!acquired) {
            const peerValue = await waitForPeerCacheFill<T>(key, startVersions);
            if (peerValue !== null) return peerValue;
        } else {
            const rechecked = await getCachedJson<T>(key);
            if (rechecked !== null) return rechecked;
        }

        const freshValue = await fetcher();
        const canStore =
            freshValue !== null &&
            freshValue !== undefined &&
            (!options?.shouldCache || options.shouldCache(freshValue));

        if (canStore) {
            await setCachedJsonIfVersionMatches(key, freshValue, applyTtlJitter(ttlSeconds), startVersions);
        }
        return freshValue;
    } finally {
        if (acquired) {
            await releaseCacheLock(lockKey, lockToken);
        }
    }
};

/** Deletes one or more unprefixed Redis cache keys and increments their invalidation versions. */
export const deleteCacheKeys = async (...keys: string[]): Promise<void> => {
    const uniqueKeys = Array.from(new Set(keys.filter(Boolean)));
    if (uniqueKeys.length === 0 || !isRedisReady(redisClient)) return;
    const versionKeys = uniqueKeys.map((k) => buildKeyVersionRedisKey(k));
    try {
        await Promise.all([
            redisClient.eval(
                INCREMENT_CACHE_VERSION_LUA_SCRIPT,
                versionKeys.length,
                ...versionKeys,
                String(CACHE_VERSION_TTL_SECONDS),
            ),
            redisClient.del(...uniqueKeys),
        ]);
    } catch {
        // Ignore Redis deletion failures.
    }
};

/** Scans and deletes Redis keys matching an unprefixed glob pattern and increments the global invalidation version. */
export const deleteCacheByPattern = async (pattern: string): Promise<void> => {
    if (!pattern || !isRedisReady(redisClient)) return;
    const prefix = `${REDIS_APP_PREFIX}:`;
    const matchPattern = pattern.startsWith(prefix) ? pattern : `${prefix}${pattern}`;
    try {
        await redisClient.incr(CACHE_GLOBAL_VERSION_KEY);
        let cursor = '0';
        do {
            const [nextCursor, matchedKeys] = await redisClient.scan(
                cursor,
                'MATCH',
                matchPattern,
                'COUNT',
                CACHE_SCAN_COUNT,
            );
            cursor = nextCursor;
            if (matchedKeys.length > 0) {
                const unprefixed = matchedKeys.map((fullKey) => {
                    return fullKey.startsWith(prefix) ? fullKey.slice(prefix.length) : fullKey;
                });
                await redisClient.del(...unprefixed);
            }
        } while (cursor !== '0');
    } catch {
        // Ignore Redis scan/delete failures.
    }
};

export const buildAuthCacheKey = (userType: AuthSubjectType, userId: string): string =>
    `${userType === 'company' ? CACHE_AUTH_COMPANY_PREFIX : CACHE_AUTH_USER_PREFIX}:${userId}`;

export const invalidateAuthUserCache = async (userType: AuthSubjectType, userId: string): Promise<void> => {
    if (!userId) return;
    await deleteCacheKeys(buildAuthCacheKey(userType, userId));
};

export const buildRbacRoleCacheKey = (roleName: string): string => `${CACHE_RBAC_ROLE_PREFIX}:${roleName}`;

export const buildRbacUserCacheKey = (userId: string): string => `${CACHE_RBAC_USER_PREFIX}:${userId}`;

export const buildBranchSettingsCacheKey = (restaurantId: string): string =>
    `${CACHE_SETTINGS_BRANCH_PREFIX}:${restaurantId}`;

export const buildCatalogCacheKey = (params: {
    page: number;
    limit: number;
    categoryId?: string;
    subCategoryId?: string;
    featuredOnly?: boolean;
}): string => {
    const cat = params.categoryId?.trim() || 'all';
    const sub = params.subCategoryId?.trim() || 'all';
    const featured = params.featuredOnly ? '1' : '0';
    return `${CACHE_CATALOG_PREFIX}:p:${params.page}:l:${params.limit}:c:${cat}:s:${sub}:f:${featured}`;
};

export const buildRestaurantListCacheKey = (page: number, limit: number): string =>
    `${CACHE_RESTAURANT_LIST_PREFIX}:p:${page}:l:${limit}`;

export const buildRestaurantDetailCacheKey = (restaurantId: string): string =>
    `${CACHE_RESTAURANT_DETAIL_PREFIX}:${restaurantId}`;

export const invalidateCatalogCache = async (): Promise<void> => {
    await deleteCacheByPattern(`${CACHE_CATALOG_PREFIX}:*`);
};

export const invalidateLandingAndCatalogCache = async (): Promise<void> => {
    await Promise.all([deleteCacheKeys(CACHE_LANDING_SHOWCASE_KEY), invalidateCatalogCache()]);
};

export const invalidateCategoryCache = async (): Promise<void> => {
    await Promise.all([deleteCacheKeys(CACHE_CATEGORY_TREE_KEY), invalidateCatalogCache()]);
};

export const invalidateCuisineCache = async (): Promise<void> => {
    await Promise.all([deleteCacheKeys(CACHE_CUISINES_ALL_KEY), invalidateCatalogCache()]);
};

export const invalidateRestaurantCache = async (restaurantId?: string): Promise<void> => {
    const tasks: Promise<void>[] = [
        deleteCacheByPattern(`${CACHE_RESTAURANT_LIST_PREFIX}:*`),
        invalidateCatalogCache(),
    ];
    if (restaurantId) {
        tasks.push(deleteCacheKeys(buildRestaurantDetailCacheKey(restaurantId)));
    } else {
        tasks.push(deleteCacheByPattern(`${CACHE_RESTAURANT_DETAIL_PREFIX}:*`));
    }
    await Promise.all(tasks);
};

const hashDashboardParams = (input: unknown): string =>
    createHash('sha256').update(JSON.stringify(input)).digest('hex').slice(0, 16);

export const buildBranchDashboardCacheKey = (restaurantId: string, query: unknown): string =>
    `${CACHE_DASHBOARD_BRANCH_PREFIX}:${restaurantId}:${hashDashboardParams(query)}`;

export const buildAdminDashboardCacheKey = (kind: 'cards' | 'graph' | 'report', query: unknown): string =>
    `${CACHE_DASHBOARD_ADMIN_PREFIX}:${kind}:${hashDashboardParams(query)}`;

export const invalidateDashboardCache = async (restaurantId?: string): Promise<void> => {
    const branchPattern = restaurantId
        ? `${CACHE_DASHBOARD_BRANCH_PREFIX}:${restaurantId}:*`
        : `${CACHE_DASHBOARD_BRANCH_PREFIX}:*`;
    await Promise.all([
        deleteCacheByPattern(`${CACHE_DASHBOARD_ADMIN_PREFIX}:*`),
        deleteCacheByPattern(branchPattern),
    ]);
};
