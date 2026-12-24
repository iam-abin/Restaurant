import { REDIS_CACHE_PREFIX } from './app-constants';

export const CACHE_AUTH_USER_PREFIX = `${REDIS_CACHE_PREFIX}:auth:user`;
export const CACHE_AUTH_COMPANY_PREFIX = `${REDIS_CACHE_PREFIX}:auth:company`;
export const CACHE_RBAC_ROLE_PREFIX = `${REDIS_CACHE_PREFIX}:rbac:role`;
export const CACHE_RBAC_USER_PREFIX = `${REDIS_CACHE_PREFIX}:rbac:user`;
export const CACHE_SETTINGS_PLATFORM_KEY = `${REDIS_CACHE_PREFIX}:settings:platform`;
export const CACHE_SETTINGS_BRANCH_PREFIX = `${REDIS_CACHE_PREFIX}:settings:branch`;
export const CACHE_CHATBOT_MODEL_KEY = `${REDIS_CACHE_PREFIX}:chatbot:model`;
export const CACHE_LANDING_SHOWCASE_KEY = `${REDIS_CACHE_PREFIX}:landing:showcase`;
export const CACHE_CATALOG_PREFIX = `${REDIS_CACHE_PREFIX}:catalog`;
export const CACHE_CATEGORY_TREE_KEY = `${REDIS_CACHE_PREFIX}:categories:tree`;
export const CACHE_CUISINES_ALL_KEY = `${REDIS_CACHE_PREFIX}:cuisines:all`;
export const CACHE_RESTAURANT_LIST_PREFIX = `${REDIS_CACHE_PREFIX}:restaurants:list`;
export const CACHE_RESTAURANT_DETAIL_PREFIX = `${REDIS_CACHE_PREFIX}:restaurants:detail`;
export const CACHE_DASHBOARD_BRANCH_PREFIX = `${REDIS_CACHE_PREFIX}:dashboard:branch`;
export const CACHE_DASHBOARD_ADMIN_PREFIX = `${REDIS_CACHE_PREFIX}:dashboard:admin`;
export const CACHE_LOCK_PREFIX = `${REDIS_CACHE_PREFIX}:lock`;
export const CACHE_GLOBAL_VERSION_KEY = `${REDIS_CACHE_PREFIX}:version:global`;
export const CACHE_KEY_VERSION_PREFIX = `${REDIS_CACHE_PREFIX}:version:key`;

export const AUTH_CACHE_TTL_SECONDS = 120;
export const RBAC_CACHE_TTL_SECONDS = 300;
export const SETTINGS_CACHE_TTL_SECONDS = 900;
export const LANDING_CACHE_TTL_SECONDS = 900;
export const CATALOG_CACHE_TTL_SECONDS = 180;
export const LOOKUP_CACHE_TTL_SECONDS = 1800;
export const RESTAURANT_CACHE_TTL_SECONDS = 300;
export const DASHBOARD_BRANCH_CACHE_TTL_SECONDS = 60;
export const DASHBOARD_ADMIN_CACHE_TTL_SECONDS = 120;
export const CACHE_VERSION_TTL_SECONDS = 3600;
export const CACHE_SCAN_COUNT = 100;

export const CACHE_STAMPEDE_LOCK_TTL_MS = 5000;
export const CACHE_STAMPEDE_WAIT_RETRIES = 6;
export const CACHE_STAMPEDE_WAIT_MS = 35;
export const CACHE_TTL_JITTER_RATIO = 0.1;

export const RELEASE_CACHE_LOCK_LUA_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
    return redis.call('DEL', KEYS[1])
end
return 0
`;

export const SET_CACHE_IF_VERSION_MATCHES_LUA_SCRIPT = `
local currentGlobalVersion = redis.call('GET', KEYS[2]) or '0'
local currentKeyVersion = redis.call('GET', KEYS[3]) or '0'
if currentGlobalVersion == ARGV[3] and currentKeyVersion == ARGV[4] then
    redis.call('SET', KEYS[1], ARGV[1], 'EX', tonumber(ARGV[2]))
    return 1
end
return 0
`;

export const INCREMENT_CACHE_VERSION_LUA_SCRIPT = `
for i = 1, #KEYS do
    redis.call('INCR', KEYS[i])
    redis.call('EXPIRE', KEYS[i], tonumber(ARGV[1]))
end
return 1
`;
