import { createHash } from 'crypto';
import { isRedisReady, redisClient } from '../config/redis';
import {
    CACHE_AUTH_COMPANY_PREFIX,
    CACHE_AUTH_USER_PREFIX,
    CACHE_CATALOG_PREFIX,
    CACHE_CATEGORY_TREE_KEY,
    CACHE_CUISINES_ALL_KEY,
    CACHE_DASHBOARD_ADMIN_PREFIX,
    CACHE_DASHBOARD_BRANCH_PREFIX,
    CACHE_LANDING_SHOWCASE_KEY,
    CACHE_RBAC_ROLE_PREFIX,
    CACHE_RBAC_USER_PREFIX,
    CACHE_RESTAURANT_DETAIL_PREFIX,
    CACHE_RESTAURANT_LIST_PREFIX,
    CACHE_SCAN_COUNT,
    CACHE_SETTINGS_BRANCH_PREFIX,
    REDIS_APP_PREFIX,
} from '../constants';
import { AuthSubjectType } from '../types';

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

/** Deletes one or more unprefixed Redis cache keys (ioredis applies keyPrefix automatically). */
export const deleteCacheKeys = async (...keys: string[]): Promise<void> => {
    const uniqueKeys = Array.from(new Set(keys.filter(Boolean)));
    if (uniqueKeys.length === 0 || !isRedisReady(redisClient)) return;
    try {
        await redisClient.del(...uniqueKeys);
    } catch {
        // Ignore Redis deletion failures.
    }
};

/** Scans and deletes Redis keys matching an unprefixed glob pattern (e.g. `cache:catalog:*`). */
export const deleteCacheByPattern = async (pattern: string): Promise<void> => {
    if (!pattern || !isRedisReady(redisClient)) return;
    const prefix = `${REDIS_APP_PREFIX}:`;
    const matchPattern = pattern.startsWith(prefix) ? pattern : `${prefix}${pattern}`;
    try {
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
