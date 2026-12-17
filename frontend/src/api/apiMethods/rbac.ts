import makeApiCall from '../apiCall';
import rbacApiUrls from '../urls/rbac';
import {
    ICompanyUserSummary,
    ICreateCompanyUserPayload,
    IPaginatedCompanyUsersResponse,
    IPermissionItem,
    IRbacUserSummary,
    IResponse,
    IRoleWithPermissions,
    IUserPermissionsDetail,
    PermissionEffect,
} from '../../types';

export const getMyPermissionsApi = async (): Promise<IResponse<string[]>> => {
    return makeApiCall<string[]>('get', rbacApiUrls.myPermissionsUrl);
};

export const getRbacRolesApi = async (): Promise<IResponse<IRoleWithPermissions[]>> => {
    return makeApiCall<IRoleWithPermissions[]>('get', rbacApiUrls.rolesUrl);
};

export const getRbacPermissionsApi = async (): Promise<IResponse<IPermissionItem[]>> => {
    return makeApiCall<IPermissionItem[]>('get', rbacApiUrls.permissionsUrl);
};

export const assignRolePermissionApi = async (data: {
    roleName: string;
    permissionName: string;
}): Promise<IResponse<string[]>> => {
    return makeApiCall<string[]>('post', rbacApiUrls.rolePermissionsUrl, data);
};

export const removeRolePermissionApi = async (data: {
    roleName: string;
    permissionName: string;
}): Promise<IResponse<string[]>> => {
    return makeApiCall<string[]>('delete', rbacApiUrls.rolePermissionsUrl, data);
};

export const resetRolePermissionsApi = async (data: { roleName: string }): Promise<IResponse<string[]>> => {
    return makeApiCall<string[]>('post', rbacApiUrls.resetRolePermissionsUrl, data);
};

export const getRbacUsersApi = async (
    search?: string,
    role?: string,
): Promise<IResponse<IRbacUserSummary[]>> => {
    return makeApiCall<IRbacUserSummary[]>('get', rbacApiUrls.usersUrl(search, role));
};

export const getUserPermissionsDetailApi = async (
    userId: string,
): Promise<IResponse<IUserPermissionsDetail>> => {
    return makeApiCall<IUserPermissionsDetail>('get', rbacApiUrls.userPermissionsUrl(userId));
};

export const setUserPermissionApi = async (
    userId: string,
    data: { permissionName: string; effect: PermissionEffect },
): Promise<IResponse<IUserPermissionsDetail>> => {
    return makeApiCall<IUserPermissionsDetail>('put', rbacApiUrls.userPermissionsUrl(userId), data);
};

export const removeUserPermissionApi = async (
    userId: string,
    data: { permissionName: string },
): Promise<IResponse<IUserPermissionsDetail>> => {
    return makeApiCall<IUserPermissionsDetail>('delete', rbacApiUrls.userPermissionsUrl(userId), data);
};

export const getCompanyUsersApi = async (options?: {
    search?: string;
    role?: string;
    branchId?: string;
    page?: number;
    limit?: number;
}): Promise<IResponse<IPaginatedCompanyUsersResponse>> => {
    return makeApiCall<IPaginatedCompanyUsersResponse>('get', rbacApiUrls.companyUsersUrl(options));
};

export const createCompanyUserApi = async (
    data: ICreateCompanyUserPayload,
): Promise<IResponse<ICompanyUserSummary>> => {
    return makeApiCall<ICompanyUserSummary>('post', rbacApiUrls.companyUsersUrl(), data);
};

export const updateCompanyUserPasswordApi = async (
    userId: string,
    data: { password: string },
): Promise<IResponse<ICompanyUserSummary>> => {
    return makeApiCall<ICompanyUserSummary>('patch', rbacApiUrls.companyUserPasswordUrl(userId), data);
};
