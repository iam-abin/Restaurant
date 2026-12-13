export enum UserRole {
    SUPER_ADMIN = 'superAdmin',
    ADMIN = 'admin',
    BRANCH_ADMIN = 'branchAdmin',
    BRANCH_EXECUTIVE = 'branchExecutive',
    USER = 'user',
}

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
    assignedBy?: string;
}
