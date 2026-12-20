import { appConfig } from '../config/app-config';
import { ActionResolution, BLOCK_TOGGLE_RULES, STATIC_ACTION_RULES } from './event-log.rules';

export type { ActionResolution };

const SENSITIVE_KEYS = new Set([
    'password',
    'newPassword',
    'confirmPassword',
    'token',
    'jwtAccessToken',
    'jwtRefreshToken',
    'resetToken',
    'otp',
    'secret',
    'apiKey',
    'encryptedApiKey',
    'geminiApiKey',
    'image',
    'imageBase64',
    'credential',
]);

type Dict = Record<string, unknown>;

const asDict = (val: unknown): Dict => {
    return val && typeof val === 'object' && !Array.isArray(val) ? (val as Dict) : {};
};

const pickString = (obj: Dict, key: string): string | undefined => {
    const val = obj[key];
    return typeof val === 'string' && val.trim() ? val.trim() : undefined;
};

const pickEntityLabel = (resData: Dict, reqData: Dict): string | undefined =>
    pickString(resData, 'name') ||
    pickString(reqData, 'name') ||
    pickString(resData, 'title') ||
    pickString(reqData, 'title') ||
    pickString(resData, 'email') ||
    pickString(reqData, 'email');

const quoted = (name?: string): string => (name ? ` "${name}"` : '');

const resolveBlockToggle = (
    cleanPath: string,
    resData: Dict,
    entityName?: string,
): ActionResolution | null => {
    for (const rule of BLOCK_TOGGLE_RULES) {
        const match = cleanPath.match(rule.pattern);
        if (!match) continue;
        const blocked = typeof resData.isBlocked === 'boolean' ? resData.isBlocked : undefined;
        return {
            actionType:
                blocked === true
                    ? `${rule.prefix}_BLOCKED`
                    : blocked === false
                      ? `${rule.prefix}_UNBLOCKED`
                      : `${rule.prefix}_BLOCK_TOGGLED`,
            resource: rule.resource,
            targetId: match[1],
            label:
                blocked === true
                    ? `Blocked ${rule.noun}${quoted(entityName)}`
                    : blocked === false
                      ? `Unblocked ${rule.noun}${quoted(entityName)}`
                      : `Updated ${rule.noun}${quoted(entityName)} block status`,
        };
    }

    return null;
};

const resolveDynamicDetails = (
    method: string,
    cleanPath: string,
    reqData: Dict,
    resData: Dict,
): ActionResolution | null => {
    const entityName = pickEntityLabel(resData, reqData);

    const closeOpenMatch = cleanPath.match(/^\/menu\/close-open\/([^/]+)$/);
    if (method === 'PATCH' && closeOpenMatch) {
        const isClosed =
            typeof resData.isClosed === 'boolean'
                ? resData.isClosed
                : typeof resData.branchDisabled === 'boolean'
                  ? resData.branchDisabled
                  : undefined;
        return {
            actionType:
                isClosed === true
                    ? 'MENU_ITEM_CLOSED'
                    : isClosed === false
                      ? 'MENU_ITEM_OPENED'
                      : 'MENU_ITEM_AVAILABILITY_TOGGLED',
            resource: 'menu',
            targetId: closeOpenMatch[1],
            label:
                isClosed === true
                    ? `Toggled menu item${quoted(entityName)} OFF (closed)`
                    : isClosed === false
                      ? `Toggled menu item${quoted(entityName)} ON (available)`
                      : `Toggled menu item${quoted(entityName)} availability`,
        };
    }

    const globalToggleMatch = cleanPath.match(/^\/menu\/admin\/products\/([^/]+)\/(?:toggle|toggle-status)$/);
    if (method === 'PATCH' && globalToggleMatch) {
        const disabled =
            typeof resData.globalDisabled === 'boolean'
                ? resData.globalDisabled
                : typeof reqData.globalDisabled === 'boolean'
                  ? reqData.globalDisabled
                  : typeof resData.isClosed === 'boolean'
                    ? resData.isClosed
                    : undefined;
        return {
            actionType:
                disabled === true
                    ? 'GLOBAL_PRODUCT_DISABLED'
                    : disabled === false
                      ? 'GLOBAL_PRODUCT_ENABLED'
                      : 'GLOBAL_PRODUCT_STATUS_TOGGLED',
            resource: 'global_product',
            targetId: globalToggleMatch[1],
            label:
                disabled === true
                    ? `Toggled global product${quoted(entityName)} OFF (disabled)`
                    : disabled === false
                      ? `Toggled global product${quoted(entityName)} ON (enabled)`
                      : `Toggled global product${quoted(entityName)} status`,
        };
    }

    const globalBranchToggleMatch = cleanPath.match(
        /^\/menu\/admin\/products\/([^/]+)\/branches\/([^/]+)\/toggle$/,
    );
    if (method === 'PATCH' && globalBranchToggleMatch) {
        const isClosed =
            typeof resData.isClosed === 'boolean'
                ? resData.isClosed
                : typeof resData.branchDisabled === 'boolean'
                  ? resData.branchDisabled
                  : undefined;
        return {
            actionType:
                isClosed === true
                    ? 'GLOBAL_PRODUCT_BRANCH_DISABLED'
                    : isClosed === false
                      ? 'GLOBAL_PRODUCT_BRANCH_ENABLED'
                      : 'GLOBAL_PRODUCT_BRANCH_TOGGLED',
            resource: 'global_product',
            targetId: globalBranchToggleMatch[1],
            label:
                isClosed === true
                    ? `Disabled global product for branch ${globalBranchToggleMatch[2]}`
                    : isClosed === false
                      ? `Enabled global product for branch ${globalBranchToggleMatch[2]}`
                      : `Toggled global product for branch ${globalBranchToggleMatch[2]}`,
        };
    }

    const categoryToggleMatch = cleanPath.match(/^\/menu\/admin\/categories\/([^/]+)\/toggle$/);
    if (method === 'PATCH' && categoryToggleMatch) {
        const isActive = typeof resData.isActive === 'boolean' ? resData.isActive : undefined;
        return {
            actionType:
                isActive === true
                    ? 'CATEGORY_ACTIVATED'
                    : isActive === false
                      ? 'CATEGORY_DEACTIVATED'
                      : 'CATEGORY_STATUS_TOGGLED',
            resource: 'category',
            targetId: categoryToggleMatch[1],
            label:
                isActive === true
                    ? `Activated category${quoted(entityName)}`
                    : isActive === false
                      ? `Deactivated category${quoted(entityName)}`
                      : `Toggled category${quoted(entityName)} status`,
        };
    }

    if (method === 'PATCH') {
        const blockResult = resolveBlockToggle(cleanPath, resData, entityName);
        if (blockResult) return blockResult;
    }

    if (method === 'PATCH' && cleanPath === '/order/update-status') {
        const nextStatus = pickString(resData, 'status') || pickString(reqData, 'status');
        return {
            actionType: 'ORDER_STATUS_UPDATED',
            resource: 'order',
            targetId: pickString(reqData, 'orderId'),
            label: nextStatus ? `Updated order status to "${nextStatus}"` : 'Updated order status',
        };
    }

    if (method === 'POST' && cleanPath === '/rbac/role-permissions/reset') {
        const roleName = pickString(reqData, 'roleName');
        return {
            actionType: 'ROLE_PERMISSIONS_RESET',
            resource: 'rbac',
            label: `Reset permissions to default for role${quoted(roleName)}`,
        };
    }

    if (cleanPath === '/rbac/role-permissions') {
        const roleName = pickString(reqData, 'roleName');
        const perm = pickString(reqData, 'permissionName');
        if (method === 'POST') {
            return {
                actionType: 'ROLE_PERMISSION_ASSIGNED',
                resource: 'rbac',
                label: `Assigned permission${quoted(perm)} to role${quoted(roleName)}`,
            };
        }
        if (method === 'DELETE') {
            return {
                actionType: 'ROLE_PERMISSION_REMOVED',
                resource: 'rbac',
                label: `Removed permission${quoted(perm)} from role${quoted(roleName)}`,
            };
        }
    }

    const userPermMatch = cleanPath.match(/^\/rbac\/user-permissions\/([^/]+)$/);
    if (userPermMatch) {
        const perm = pickString(reqData, 'permissionName');
        const effect = pickString(reqData, 'effect');
        if (method === 'PUT') {
            return {
                actionType: 'USER_PERMISSION_OVERRIDDEN',
                resource: 'rbac',
                targetId: userPermMatch[1],
                label: `Set user permission${quoted(perm)}${effect ? ` (${effect})` : ''}`,
            };
        }
        if (method === 'DELETE') {
            return {
                actionType: 'USER_PERMISSION_RESET',
                resource: 'rbac',
                targetId: userPermMatch[1],
                label: `Removed user permission override${quoted(perm)}`,
            };
        }
    }

    const holidayMatch = cleanPath.match(/^\/restaurant\/branches\/([^/]+)\/holidays(?:\/([^/]+))?$/);
    if (holidayMatch) {
        const holidayDate = holidayMatch[2] || pickString(reqData, 'date');
        if (method === 'POST') {
            return {
                actionType: 'BRANCH_HOLIDAY_MARKED',
                resource: 'branch_holiday',
                targetId: holidayMatch[1],
                label: `Marked branch holiday${holidayDate ? ` (${holidayDate})` : ''}`,
            };
        }
        if (method === 'DELETE') {
            return {
                actionType: 'BRANCH_HOLIDAY_REMOVED',
                resource: 'branch_holiday',
                targetId: holidayMatch[1],
                label: `Removed branch holiday${holidayDate ? ` (${holidayDate})` : ''}`,
            };
        }
    }

    if (method === 'PATCH' && cleanPath.startsWith('/support/admin/')) {
        const supportId = cleanPath.split('/')[3];
        const nextStatus = pickString(reqData, 'status') || pickString(resData, 'status');
        return {
            actionType: 'ADMIN_UPDATE_SUPPORT_REQUEST',
            resource: 'support',
            targetId: supportId,
            label: nextStatus
                ? `Updated support request status to "${nextStatus}"`
                : 'Updated support request status',
        };
    }

    return null;
};

export const resolveCompanyActionDetails = (
    method: string,
    rawPath: string,
    body?: unknown,
    responseBody?: unknown,
): ActionResolution => {
    const cleanPath =
        (rawPath.split('?')[0] || '').replace(new RegExp(`^${appConfig.API_PREFIX}`), '') || '/';
    const normalizedMethod = method.toUpperCase();
    const reqData = asDict(body);
    const resEnvelope = asDict(responseBody);
    const resData = asDict(resEnvelope.data);

    const dynamicResult = resolveDynamicDetails(normalizedMethod, cleanPath, reqData, resData);
    if (dynamicResult) return dynamicResult;

    const entityName = pickEntityLabel(resData, reqData);
    for (const rule of STATIC_ACTION_RULES) {
        if (rule.method !== normalizedMethod) continue;
        const match = cleanPath.match(rule.pattern);
        if (match) {
            return {
                actionType: rule.actionType,
                resource: rule.resource,
                ...(match[1] ? { targetId: match[1] } : {}),
                label: `${rule.verb} ${rule.noun}${quoted(entityName)}`,
            };
        }
    }

    const segments = cleanPath.split('/').filter(Boolean);
    const resource = segments[0] || 'system';
    const lastId = [...segments].reverse().find((seg) => /^[a-f0-9]{24}$/i.test(seg));

    return {
        actionType: `${normalizedMethod}_${resource.toUpperCase()}`,
        resource,
        ...(lastId ? { targetId: lastId } : {}),
        label: `${normalizedMethod} ${cleanPath}`,
    };
};

const sanitizeValue = (value: unknown, depth = 0): unknown => {
    if (value === null || value === undefined || depth > 3) return undefined;
    if (typeof value === 'string') {
        if (value.startsWith('data:') && value.length > 100) return '[REDACTED_DATA_URI]';
        return value.length > 200 ? `${value.slice(0, 200)}...` : value;
    }
    if (typeof value === 'number' || typeof value === 'boolean') return value;
    if (Array.isArray(value)) {
        return value.slice(0, 10).map((item) => sanitizeValue(item, depth + 1));
    }
    if (typeof value === 'object') {
        const sanitized: Record<string, unknown> = {};
        for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
            if (SENSITIVE_KEYS.has(key)) {
                sanitized[key] = '[REDACTED]';
                continue;
            }
            const nextVal = sanitizeValue(val, depth + 1);
            if (nextVal !== undefined) {
                sanitized[key] = nextVal;
            }
        }
        return sanitized;
    }
    return undefined;
};

export const sanitizeEventMetadata = (
    body: unknown,
    params: unknown,
    query: unknown,
): Record<string, unknown> | undefined => {
    const metadata: Record<string, unknown> = {};

    const cleanParams = sanitizeValue(params);
    if (cleanParams && typeof cleanParams === 'object' && Object.keys(cleanParams).length > 0) {
        metadata.params = cleanParams;
    }

    const cleanQuery = sanitizeValue(query);
    if (cleanQuery && typeof cleanQuery === 'object' && Object.keys(cleanQuery).length > 0) {
        metadata.query = cleanQuery;
    }

    const cleanBody = sanitizeValue(body);
    if (cleanBody && typeof cleanBody === 'object' && Object.keys(cleanBody).length > 0) {
        metadata.payload = cleanBody;
    }

    return Object.keys(metadata).length > 0 ? metadata : undefined;
};
