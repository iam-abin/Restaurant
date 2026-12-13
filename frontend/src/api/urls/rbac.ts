const RBAC_URL = '/rbac';

const rbacApiUrls = {
    myPermissionsUrl: `${RBAC_URL}/my-permissions`,
    rolesUrl: `${RBAC_URL}/roles`,
    permissionsUrl: `${RBAC_URL}/permissions`,
    rolePermissionsUrl: `${RBAC_URL}/role-permissions`,
    usersUrl: (search?: string, role?: string) => {
        const params = new URLSearchParams();
        if (search) params.set('search', search);
        if (role) params.set('role', role);
        const queryString = params.toString();
        return `${RBAC_URL}/users${queryString ? `?${queryString}` : ''}`;
    },
    userPermissionsUrl: (userId: string) => `${RBAC_URL}/user-permissions/${userId}`,
};

export default rbacApiUrls;
