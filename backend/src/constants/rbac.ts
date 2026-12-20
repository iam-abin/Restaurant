import { UserRole } from '../types';

export const PERMISSIONS = Object.freeze({
    // Admin management (superAdmin only)
    ADMIN_CREATE: 'admin:create',
    ADMIN_READ: 'admin:read',
    ADMIN_UPDATE: 'admin:update',
    ADMIN_BLOCK: 'admin:block',

    // RBAC management (superAdmin only)
    RBAC_READ: 'rbac:read',
    RBAC_MANAGE: 'rbac:manage',

    // Audit / Event logs (superAdmin only)
    EVENT_LOG_READ: 'event_log:read',

    // Session management (superAdmin only for managing other users)
    SESSION_READ: 'session:read',
    SESSION_REVOKE: 'session:revoke',

    // Support & Contact Us management
    SUPPORT_READ: 'support:read',
    SUPPORT_UPDATE: 'support:update',
    SUPPORT_TICKET_CREATE: 'support_ticket:create',
    SUPPORT_TICKET_READ_OWN: 'support_ticket:read_own',

    // Blog CMS (superAdmin only)
    BLOG_CREATE: 'blog:create',
    BLOG_READ: 'blog:read',
    BLOG_UPDATE: 'blog:update',
    BLOG_DELETE: 'blog:delete',

    // Chatbot Knowledge Base (superAdmin only)
    KNOWLEDGE_BASE_READ: 'knowledge_base:read',
    KNOWLEDGE_BASE_MANAGE: 'knowledge_base:manage',

    // Branch / restaurant management
    BRANCH_CREATE: 'branch:create',
    BRANCH_READ: 'branch:read',
    BRANCH_READ_OWN: 'branch:read_own',
    BRANCH_UPDATE: 'branch:update',
    BRANCH_BLOCK: 'branch:block',

    // Branch admin management
    BRANCH_ADMIN_CREATE: 'branch_admin:create',
    BRANCH_ADMIN_READ: 'branch_admin:read',
    BRANCH_ADMIN_UPDATE: 'branch_admin:update',
    BRANCH_ADMIN_BLOCK: 'branch_admin:block',

    // Branch executive management
    BRANCH_EXECUTIVE_CREATE: 'branch_executive:create',
    BRANCH_EXECUTIVE_READ: 'branch_executive:read',
    BRANCH_EXECUTIVE_UPDATE: 'branch_executive:update',
    BRANCH_EXECUTIVE_BLOCK: 'branch_executive:block',

    // Customer / user management
    USER_READ: 'user:read',
    USER_SEARCH: 'user:search',
    USER_BLOCK: 'user:block',

    // Profile
    PROFILE_READ: 'profile:read',
    PROFILE_UPDATE: 'profile:update',

    // Menu management
    MENU_CREATE: 'menu:create',
    MENU_READ: 'menu:read',
    MENU_UPDATE: 'menu:update',
    MENU_TOGGLE_STATUS: 'menu:toggle_status',

    // Cuisine
    CUISINE_READ: 'cuisine:read',
    CUISINE_SEARCH: 'cuisine:search',

    // Cart
    CART_CREATE: 'cart:create',
    CART_READ: 'cart:read',
    CART_UPDATE: 'cart:update',
    CART_DELETE: 'cart:delete',

    // Orders
    ORDER_CREATE: 'order:create',
    ORDER_READ_OWN: 'order:read_own',
    ORDER_READ_BRANCH: 'order:read_branch',
    ORDER_UPDATE_STATUS: 'order:update_status',

    // Rating
    RATING_CREATE: 'rating:create',

    // Dashboards
    DASHBOARD_ADMIN_READ: 'dashboard:admin_read',
    DASHBOARD_BRANCH_READ: 'dashboard:branch_read',
} as const);

export type PermissionName = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: PermissionName[] = Object.values(PERMISSIONS);

const ADMIN_EXCLUDED_PERMISSIONS: ReadonlySet<PermissionName> = new Set([
    PERMISSIONS.ADMIN_CREATE,
    PERMISSIONS.ADMIN_READ,
    PERMISSIONS.ADMIN_UPDATE,
    PERMISSIONS.ADMIN_BLOCK,
    PERMISSIONS.RBAC_READ,
    PERMISSIONS.RBAC_MANAGE,
    PERMISSIONS.EVENT_LOG_READ,
    PERMISSIONS.SESSION_READ,
    PERMISSIONS.SESSION_REVOKE,
    PERMISSIONS.SUPPORT_READ,
    PERMISSIONS.SUPPORT_UPDATE,
    PERMISSIONS.BLOG_CREATE,
    PERMISSIONS.BLOG_READ,
    PERMISSIONS.BLOG_UPDATE,
    PERMISSIONS.BLOG_DELETE,
    PERMISSIONS.KNOWLEDGE_BASE_READ,
    PERMISSIONS.KNOWLEDGE_BASE_MANAGE,
]);

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
    [UserRole.SUPER_ADMIN]: 'Full platform access including admin and RBAC management',
    [UserRole.ADMIN]: 'Full platform access except managing admin/superAdmin accounts and RBAC',
    [UserRole.BRANCH_ADMIN]: 'Manages assigned branch, menus, branch orders, and branch executives',
    [UserRole.BRANCH_EXECUTIVE]: 'Handles branch order queue status updates and item availability',
    [UserRole.USER]: 'Customer self-ordering, payment, order tracking, and rating',
};

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, PermissionName[]> = {
    [UserRole.SUPER_ADMIN]: [...ALL_PERMISSIONS],
    [UserRole.ADMIN]: ALL_PERMISSIONS.filter((permission) => !ADMIN_EXCLUDED_PERMISSIONS.has(permission)),
    [UserRole.BRANCH_ADMIN]: [
        PERMISSIONS.BRANCH_READ_OWN,
        PERMISSIONS.BRANCH_UPDATE,
        PERMISSIONS.BRANCH_EXECUTIVE_CREATE,
        PERMISSIONS.BRANCH_EXECUTIVE_READ,
        PERMISSIONS.BRANCH_EXECUTIVE_UPDATE,
        PERMISSIONS.BRANCH_EXECUTIVE_BLOCK,
        PERMISSIONS.MENU_CREATE,
        PERMISSIONS.MENU_READ,
        PERMISSIONS.MENU_UPDATE,
        PERMISSIONS.MENU_TOGGLE_STATUS,
        PERMISSIONS.CUISINE_SEARCH,
        PERMISSIONS.ORDER_READ_BRANCH,
        PERMISSIONS.ORDER_UPDATE_STATUS,
        PERMISSIONS.DASHBOARD_BRANCH_READ,
    ],
    [UserRole.BRANCH_EXECUTIVE]: [
        PERMISSIONS.BRANCH_READ_OWN,
        PERMISSIONS.MENU_READ,
        PERMISSIONS.MENU_TOGGLE_STATUS,
        PERMISSIONS.ORDER_READ_BRANCH,
        PERMISSIONS.ORDER_UPDATE_STATUS,
    ],
    [UserRole.USER]: [
        PERMISSIONS.PROFILE_READ,
        PERMISSIONS.PROFILE_UPDATE,
        PERMISSIONS.CUISINE_READ,
        PERMISSIONS.MENU_READ,
        PERMISSIONS.CART_CREATE,
        PERMISSIONS.CART_READ,
        PERMISSIONS.CART_UPDATE,
        PERMISSIONS.CART_DELETE,
        PERMISSIONS.ORDER_CREATE,
        PERMISSIONS.ORDER_READ_OWN,
        PERMISSIONS.RATING_CREATE,
        PERMISSIONS.SUPPORT_TICKET_CREATE,
        PERMISSIONS.SUPPORT_TICKET_READ_OWN,
    ],
};
