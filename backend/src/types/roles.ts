export enum UserRole {
    SUPER_ADMIN = 'superAdmin',
    ADMIN = 'admin',
    BRANCH_ADMIN = 'branchAdmin',
    BRANCH_EXECUTIVE = 'branchExecutive',
    USER = 'user',
}

export type CompanyRole =
    | UserRole.SUPER_ADMIN
    | UserRole.ADMIN
    | UserRole.BRANCH_ADMIN
    | UserRole.BRANCH_EXECUTIVE;

export const COMPANY_USER_ROLES: readonly CompanyRole[] = [
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.BRANCH_ADMIN,
    UserRole.BRANCH_EXECUTIVE,
];

export type AuthSubjectType = 'customer' | 'company';

export interface IRole {
    _id: string;
    name: UserRole | string;
    description?: string;
    isSystem: boolean;
    isActive: boolean;
}

export interface IPermission {
    _id: string;
    name: string;
    resource: string;
    action: string;
    description?: string;
    isActive: boolean;
}

export type PermissionEffect = 'allow' | 'deny';

export interface IRolePermission {
    _id: string;
    roleId: string;
    permissionId: string;
}

export interface IUserPermission {
    _id: string;
    userId: string;
    permissionId: string;
    effect: PermissionEffect;
    userType?: AuthSubjectType;
    assignedBy?: string;
}
