export interface ActionResolution {
    actionType: string;
    resource: string;
    targetId?: string;
    label: string;
}

export interface StaticActionRule {
    method: string;
    pattern: RegExp;
    actionType: string;
    resource: string;
    verb: string;
    noun: string;
}

export const BLOCK_TOGGLE_RULES = [
    {
        pattern: /^\/restaurant\/branches\/([^/]+)\/block$/,
        prefix: 'BRANCH',
        resource: 'branch',
        noun: 'branch',
    },
    {
        pattern: /^\/restaurant\/branches\/[^/]+\/staff\/([^/]+)\/block$/,
        prefix: 'BRANCH_STAFF',
        resource: 'branch_staff',
        noun: 'branch staff',
    },
    {
        pattern: /^\/restaurant\/branch-staff\/([^/]+)\/block$/,
        prefix: 'BRANCH_STAFF',
        resource: 'branch_staff',
        noun: 'branch staff',
    },
    {
        pattern: /^\/auth\/block-unblock\/([^/]+)$/,
        prefix: 'CUSTOMER',
        resource: 'customer',
        noun: 'customer',
    },
] as const;

export const STATIC_ACTION_RULES: StaticActionRule[] = [
    {
        method: 'DELETE',
        pattern: /^\/auth\/sessions\/([^/]+)$/,
        actionType: 'OWN_SESSION_REVOKED',
        resource: 'session',
        verb: 'Revoked',
        noun: 'active device session',
    },
    {
        method: 'POST',
        pattern: /^\/auth\/logout-all$/,
        actionType: 'COMPANY_LOGOUT_ALL',
        resource: 'auth',
        verb: 'Signed out',
        noun: 'all active device sessions',
    },
    {
        method: 'POST',
        pattern: /^\/auth\/admin\/sessions\/([^/]+)\/logout-all$/,
        actionType: 'ADMIN_REVOKE_USER_ALL_SESSIONS',
        resource: 'session',
        verb: 'Revoked',
        noun: 'all sessions for user',
    },
    {
        method: 'DELETE',
        pattern: /^\/auth\/admin\/sessions\/([^/]+)\/[^/]+$/,
        actionType: 'ADMIN_REVOKE_USER_SESSION',
        resource: 'session',
        verb: 'Revoked',
        noun: 'device session for user',
    },
    {
        method: 'POST',
        pattern: /^\/blogs\/admin$/,
        actionType: 'BLOG_CREATED',
        resource: 'blog',
        verb: 'Published',
        noun: 'blog post',
    },
    {
        method: 'PATCH',
        pattern: /^\/blogs\/admin\/([^/]+)$/,
        actionType: 'BLOG_UPDATED',
        resource: 'blog',
        verb: 'Updated',
        noun: 'blog post',
    },
    {
        method: 'DELETE',
        pattern: /^\/blogs\/admin\/([^/]+)$/,
        actionType: 'BLOG_DELETED',
        resource: 'blog',
        verb: 'Deleted',
        noun: 'blog post',
    },
    {
        method: 'POST',
        pattern: /^\/rbac\/company-users$/,
        actionType: 'COMPANY_USER_CREATED',
        resource: 'rbac',
        verb: 'Created',
        noun: 'company user',
    },
    {
        method: 'PATCH',
        pattern: /^\/rbac\/company-users\/([^/]+)\/password$/,
        actionType: 'COMPANY_USER_PASSWORD_UPDATED',
        resource: 'rbac',
        verb: 'Updated password for',
        noun: 'company staff account',
    },
    {
        method: 'POST',
        pattern: /^\/restaurant\/branches$/,
        actionType: 'BRANCH_CREATED',
        resource: 'branch',
        verb: 'Created',
        noun: 'branch',
    },
    {
        method: 'PATCH',
        pattern: /^\/restaurant\/branches\/([^/]+)$/,
        actionType: 'BRANCH_UPDATED',
        resource: 'branch',
        verb: 'Updated',
        noun: 'branch',
    },
    {
        method: 'POST',
        pattern: /^\/restaurant\/(?:branches\/[^/]+\/staff|branch-staff)$/,
        actionType: 'BRANCH_STAFF_CREATED',
        resource: 'branch_staff',
        verb: 'Added',
        noun: 'branch staff member',
    },
    {
        method: 'PATCH',
        pattern: /^\/restaurant\/(?:branches\/[^/]+\/staff|branch-staff)\/([^/]+)$/,
        actionType: 'BRANCH_STAFF_UPDATED',
        resource: 'branch_staff',
        verb: 'Updated',
        noun: 'branch staff member',
    },
    {
        method: 'PUT',
        pattern: /^\/restaurant\/timings\/default$/,
        actionType: 'DEFAULT_TIMING_UPDATED',
        resource: 'branch_timing',
        verb: 'Updated',
        noun: 'SuperAdmin default branch schedule',
    },
    {
        method: 'PUT',
        pattern: /^\/restaurant\/branches\/([^/]+)\/timing$/,
        actionType: 'BRANCH_TIMING_UPDATED',
        resource: 'branch_timing',
        verb: 'Updated',
        noun: 'branch weekly timing',
    },
    {
        method: 'POST',
        pattern: /^\/restaurant\/branches\/([^/]+)\/timing\/reset$/,
        actionType: 'BRANCH_TIMING_RESET',
        resource: 'branch_timing',
        verb: 'Reset',
        noun: 'branch timing to default',
    },
    {
        method: 'PUT',
        pattern: /^\/settings\/platform$/,
        actionType: 'PLATFORM_SETTINGS_UPDATED',
        resource: 'feature_settings',
        verb: 'Updated',
        noun: 'global platform feature settings',
    },
    {
        method: 'PUT',
        pattern: /^\/settings\/branches\/([^/]+)$/,
        actionType: 'BRANCH_SETTINGS_UPDATED',
        resource: 'feature_settings',
        verb: 'Updated',
        noun: 'branch feature settings',
    },
    {
        method: 'POST',
        pattern: /^\/settings\/branches\/([^/]+)\/reset$/,
        actionType: 'BRANCH_SETTINGS_RESET',
        resource: 'feature_settings',
        verb: 'Reset',
        noun: 'branch feature settings to default',
    },
    {
        method: 'PATCH',
        pattern: /^\/restaurant(?:\/[^/]+)?$/,
        actionType: 'BRANCH_PROFILE_UPDATED',
        resource: 'branch',
        verb: 'Updated',
        noun: 'branch profile',
    },
    {
        method: 'POST',
        pattern: /^\/menu\/admin\/products$/,
        actionType: 'GLOBAL_PRODUCT_CREATED',
        resource: 'global_product',
        verb: 'Created',
        noun: 'global product',
    },
    {
        method: 'PATCH',
        pattern: /^\/menu\/admin\/products\/([^/]+)$/,
        actionType: 'GLOBAL_PRODUCT_UPDATED',
        resource: 'global_product',
        verb: 'Updated',
        noun: 'global product',
    },
    {
        method: 'POST',
        pattern: /^\/menu\/admin\/categories$/,
        actionType: 'CATEGORY_CREATED',
        resource: 'category',
        verb: 'Created',
        noun: 'category',
    },
    {
        method: 'PATCH',
        pattern: /^\/menu\/admin\/categories\/([^/]+)$/,
        actionType: 'CATEGORY_UPDATED',
        resource: 'category',
        verb: 'Updated',
        noun: 'category',
    },
    {
        method: 'DELETE',
        pattern: /^\/menu\/admin\/categories\/([^/]+)$/,
        actionType: 'CATEGORY_DELETED',
        resource: 'category',
        verb: 'Deleted',
        noun: 'category',
    },
    {
        method: 'POST',
        pattern: /^\/menu$/,
        actionType: 'MENU_ITEM_CREATED',
        resource: 'menu',
        verb: 'Added',
        noun: 'menu item',
    },
    {
        method: 'PATCH',
        pattern: /^\/menu\/([^/]+)$/,
        actionType: 'MENU_ITEM_UPDATED',
        resource: 'menu',
        verb: 'Updated',
        noun: 'menu item',
    },
    {
        method: 'PATCH',
        pattern: /^\/profile\/customers\/([^/]+)$/,
        actionType: 'CUSTOMER_UPDATED',
        resource: 'customer',
        verb: 'Updated',
        noun: 'customer profile',
    },
];
