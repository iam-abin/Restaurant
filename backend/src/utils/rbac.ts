import { AuthSubjectType, PermissionEffect, UserRole } from '../types';

export interface IRbacAccountLike {
    _id: { toString(): string } | string;
    name: string;
    email: string;
    role: UserRole | string;
    isBlocked: boolean;
    isVerified: boolean;
}

export interface IRbacUserSummary {
    _id: string;
    name: string;
    email: string;
    role: UserRole | string;
    userType: AuthSubjectType;
    isBlocked: boolean;
    isVerified: boolean;
}

export const computeEffectivePermissions = (
    rolePermissions: string[],
    userEntries: ReadonlyArray<{ permissionName: string; effect: PermissionEffect }>,
): string[] => {
    const effectiveSet = new Set<string>(rolePermissions);
    for (const entry of userEntries) {
        if (entry.effect === 'allow') {
            effectiveSet.add(entry.permissionName);
        } else {
            effectiveSet.delete(entry.permissionName);
        }
    }
    return Array.from(effectiveSet).sort();
};

export const toRbacUserSummary = (
    account: IRbacAccountLike,
    userType: AuthSubjectType,
): IRbacUserSummary => ({
    _id: typeof account._id === 'string' ? account._id : account._id.toString(),
    name: account.name,
    email: account.email,
    role: account.role,
    userType,
    isBlocked: account.isBlocked,
    isVerified: account.isVerified,
});
