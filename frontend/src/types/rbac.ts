import { UserRole } from './roles';

export type PermissionEffect = 'allow' | 'deny';

export interface IRoleItem {
    _id: string;
    name: UserRole | string;
    description?: string;
    isSystem: boolean;
    isActive: boolean;
}

export interface IPermissionItem {
    _id: string;
    name: string;
    resource: string;
    action: string;
    description?: string;
    isActive: boolean;
}

export interface IRoleWithPermissions {
    role: IRoleItem;
    permissions: string[];
    defaultPermissions?: string[];
}

export interface IRbacUserSummary {
    _id: string;
    name: string;
    email: string;
    role: UserRole | string;
    userType?: 'customer' | 'company';
    isBlocked: boolean;
    isVerified: boolean;
}

export interface IUserPermissionOverride {
    permissionName: string;
    effect: PermissionEffect;
}

export interface IUserPermissionsDetail {
    user: IRbacUserSummary;
    rolePermissions: string[];
    userPermissions: IUserPermissionOverride[];
    effectivePermissions: string[];
}

export type CompanyStaffRole = UserRole.ADMIN | UserRole.BRANCH_ADMIN | UserRole.BRANCH_EXECUTIVE;

export interface ICreateCompanyUserPayload {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role: CompanyStaffRole | string;
    branchId?: string;
}

export interface ICompanyUserSummary {
    _id: string;
    name: string;
    email: string;
    phone?: number;
    role: UserRole | string;
    branchId?: string | null;
    isBlocked: boolean;
    isVerified: boolean;
    createdAt?: string;
}

export interface IPaginatedCompanyUsersResponse {
    companyUsers: ICompanyUserSummary[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
}
