const RBAC_URL = '/rbac';

const rbacApiUrls = {
    myPermissionsUrl: `${RBAC_URL}/my-permissions`,
    rolesUrl: `${RBAC_URL}/roles`,
    permissionsUrl: `${RBAC_URL}/permissions`,
    rolePermissionsUrl: `${RBAC_URL}/role-permissions`,
    resetRolePermissionsUrl: `${RBAC_URL}/role-permissions/reset`,
    usersUrl: (search?: string, role?: string) => {
        const params = new URLSearchParams();
        if (search) params.set('search', search);
        if (role) params.set('role', role);
        const queryString = params.toString();
        return `${RBAC_URL}/users${queryString ? `?${queryString}` : ''}`;
    },
    userPermissionsUrl: (userId: string) => `${RBAC_URL}/user-permissions/${userId}`,
    companyUsersUrl: (options?: {
        search?: string;
        role?: string;
        branchId?: string;
        page?: number;
        limit?: number;
    }) => {
        const params = new URLSearchParams();
        if (options?.search) params.set('search', options.search);
        if (options?.role) params.set('role', options.role);
        if (options?.branchId) params.set('branchId', options.branchId);
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        const queryString = params.toString();
        return `${RBAC_URL}/company-users${queryString ? `?${queryString}` : ''}`;
    },
    companyUserPasswordUrl: (userId: string) => `${RBAC_URL}/company-users/${userId}/password`,
};

export default rbacApiUrls;
