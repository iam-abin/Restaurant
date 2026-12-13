import { autoInjectable } from 'tsyringe';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, ROLE_DESCRIPTIONS } from '../constants';
import { IPermissionDocument, IRoleDocument, IUserDocument } from '../database/models';
import {
    PermissionRepository,
    RolePermissionRepository,
    RoleRepository,
    UserPermissionEntry,
    UserPermissionRepository,
    UserRepository,
} from '../database/repositories';
import { BadRequestError, NotFoundError } from '../errors';
import { IUser, PermissionEffect, UserRole } from '../types';

export interface RbacSubject {
    userId: string;
    role: UserRole | string;
}

export interface UserPermissionsDetail {
    user: Pick<IUser, '_id' | 'name' | 'email' | 'role' | 'isBlocked' | 'isVerified'>;
    rolePermissions: string[];
    userPermissions: UserPermissionEntry[];
    effectivePermissions: string[];
}

@autoInjectable()
export class RbacService {
    constructor(
        private readonly roleRepository: RoleRepository,
        private readonly permissionRepository: PermissionRepository,
        private readonly rolePermissionRepository: RolePermissionRepository,
        private readonly userPermissionRepository: UserPermissionRepository,
        private readonly userRepository: UserRepository,
    ) {}

    /**
     * Idempotently seeds default roles, colon-separated permissions, and initial role-permission mappings in DB.
     */
    public seedRolesAndPermissions = async (): Promise<void> => {
        for (const permissionName of ALL_PERMISSIONS) {
            const [resource, ...actionParts] = permissionName.split(':');
            const action = actionParts.join(':');
            await this.permissionRepository.upsertPermission({
                name: permissionName,
                resource,
                action,
                description: `Allows ${action.replace(/_/g, ' ')} on ${resource.replace(/_/g, ' ')}`,
                isActive: true,
            });
        }

        const allPermissions = await this.permissionRepository.findByNames(ALL_PERMISSIONS);
        const permissionIdByName = new Map<string, string>(
            allPermissions.map((permission) => [permission.name, permission._id.toString()]),
        );

        const roleIdByName = new Map<string, string>();

        for (const roleName of Object.values(UserRole)) {
            const role = await this.roleRepository.upsertRole({
                name: roleName,
                description: ROLE_DESCRIPTIONS[roleName],
                isSystem: true,
                isActive: true,
            });
            roleIdByName.set(role.name, role._id.toString());

            const existingMappingsCount = await this.rolePermissionRepository.countByRoleId(
                role._id.toString(),
            );
            if (existingMappingsCount === 0) {
                const defaultPermissions = DEFAULT_ROLE_PERMISSIONS[roleName] ?? [];
                for (const permissionName of defaultPermissions) {
                    const permissionId = permissionIdByName.get(permissionName);
                    if (permissionId) {
                        await this.rolePermissionRepository.assignPermission(
                            role._id.toString(),
                            permissionId,
                        );
                    }
                }
            }
        }

        // Ensure user_permissions collection/index exists even when empty, and backfill users.roleId
        await this.userPermissionRepository.ensureCollection();
        await this.userRepository.migrateLegacyRolesAndBackfillRoleIds(roleIdByName);
    };

    /**
     * Fetches active role-level permission names directly from DB.
     */
    public getRolePermissionsFromDb = async (roleName: UserRole | string): Promise<string[]> => {
        const role = await this.roleRepository.findByName(roleName);
        if (!role) return [];
        return this.rolePermissionRepository.findPermissionsByRoleId(role._id.toString());
    };

    /**
     * Evaluates whether a subject (userId + role) has the required permissions directly from DB.
     * Precedence:
     * 1. Check userId-level permissions in `user_permissions` (allow / deny).
     * 2. If not found for a permission, fall back to role-level permissions in `role_permissions`.
     */
    public hasPermissions = async (
        subject: RbacSubject,
        requiredPermissions: string[],
        mode: 'all' | 'any' = 'all',
    ): Promise<boolean> => {
        if (requiredPermissions.length === 0) return true;

        const normalizedRequired = requiredPermissions.map((perm) => perm.toLowerCase());
        const userEntries = await this.userPermissionRepository.findByUserId(subject.userId);
        const userOverrideMap = new Map<string, PermissionEffect>(
            userEntries.map((entry) => [entry.permissionName, entry.effect]),
        );

        // Only query role permissions if at least one required permission is not resolved at userId level
        const unresolved = normalizedRequired.filter((perm) => !userOverrideMap.has(perm));
        const rolePermissionSet = new Set<string>(
            unresolved.length > 0 ? await this.getRolePermissionsFromDb(subject.role) : [],
        );

        const checkSinglePermission = (permissionName: string): boolean => {
            const userOverride = userOverrideMap.get(permissionName);
            if (userOverride !== undefined) {
                return userOverride === 'allow';
            }
            return rolePermissionSet.has(permissionName);
        };

        if (mode === 'any') {
            return normalizedRequired.some(checkSinglePermission);
        }
        return normalizedRequired.every(checkSinglePermission);
    };

    /**
     * Computes effective permissions for a user directly from DB (user_permissions overriding role_permissions).
     */
    public getEffectivePermissions = async (userId: string, roleName: string): Promise<string[]> => {
        const [rolePermissions, userEntries] = await Promise.all([
            this.getRolePermissionsFromDb(roleName),
            this.userPermissionRepository.findByUserId(userId),
        ]);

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

    public getAllRolesWithPermissions = async (): Promise<
        Array<{ role: IRoleDocument; permissions: string[] }>
    > => {
        const roles = await this.roleRepository.findAll();
        return Promise.all(
            roles.map(async (role) => ({
                role,
                permissions: await this.rolePermissionRepository.findPermissionsByRoleId(role._id.toString()),
            })),
        );
    };

    public getAllPermissions = async (): Promise<IPermissionDocument[]> => {
        return this.permissionRepository.findAll();
    };

    public assignPermissionToRole = async (roleName: string, permissionName: string): Promise<string[]> => {
        const role = await this.roleRepository.findByName(roleName);
        if (!role) throw new NotFoundError(`Role '${roleName}' not found`);

        const permission = await this.permissionRepository.findByName(permissionName);
        if (!permission) throw new NotFoundError(`Permission '${permissionName}' not found`);

        await this.rolePermissionRepository.assignPermission(role._id.toString(), permission._id.toString());
        return this.getRolePermissionsFromDb(role.name);
    };

    public removePermissionFromRole = async (roleName: string, permissionName: string): Promise<string[]> => {
        const role = await this.roleRepository.findByName(roleName);
        if (!role) throw new NotFoundError(`Role '${roleName}' not found`);

        if (role.name === UserRole.SUPER_ADMIN) {
            throw new BadRequestError('Cannot remove permissions from superAdmin role');
        }

        const permission = await this.permissionRepository.findByName(permissionName);
        if (!permission) throw new NotFoundError(`Permission '${permissionName}' not found`);

        await this.rolePermissionRepository.removePermission(role._id.toString(), permission._id.toString());
        return this.getRolePermissionsFromDb(role.name);
    };

    public getUsersForRbac = async (search?: string, role?: string): Promise<IUser[]> => {
        return this.userRepository.findUsersForRbac(search, role);
    };

    public getUserPermissionsDetail = async (targetUserId: string): Promise<UserPermissionsDetail> => {
        const user: IUserDocument | null = await this.userRepository.findUserById(targetUserId);
        if (!user) throw new NotFoundError('User not found');

        const [rolePermissions, userPermissions] = await Promise.all([
            this.getRolePermissionsFromDb(user.role),
            this.userPermissionRepository.findByUserId(targetUserId),
        ]);

        const effectiveSet = new Set<string>(rolePermissions);
        for (const entry of userPermissions) {
            if (entry.effect === 'allow') {
                effectiveSet.add(entry.permissionName);
            } else {
                effectiveSet.delete(entry.permissionName);
            }
        }

        return {
            user: {
                _id: user._id.toString(),
                name: user.name,
                email: user.email,
                role: user.role,
                isBlocked: user.isBlocked,
                isVerified: user.isVerified,
            },
            rolePermissions,
            userPermissions,
            effectivePermissions: Array.from(effectiveSet).sort(),
        };
    };

    public setUserPermission = async (
        targetUserId: string,
        permissionName: string,
        effect: PermissionEffect,
        assignedBy?: string,
    ): Promise<UserPermissionsDetail> => {
        const user: IUserDocument | null = await this.userRepository.findUserById(targetUserId);
        if (!user) throw new NotFoundError('User not found');

        if (user.role === UserRole.SUPER_ADMIN && effect === 'deny') {
            throw new BadRequestError('Cannot deny permissions on a superAdmin account');
        }

        const permission = await this.permissionRepository.findByName(permissionName);
        if (!permission) throw new NotFoundError(`Permission '${permissionName}' not found`);

        await this.userPermissionRepository.upsertUserPermission({
            userId: targetUserId,
            permissionId: permission._id.toString(),
            effect,
            assignedBy,
        });

        return this.getUserPermissionsDetail(targetUserId);
    };

    public removeUserPermission = async (
        targetUserId: string,
        permissionName: string,
    ): Promise<UserPermissionsDetail> => {
        const user: IUserDocument | null = await this.userRepository.findUserById(targetUserId);
        if (!user) throw new NotFoundError('User not found');

        const permission = await this.permissionRepository.findByName(permissionName);
        if (!permission) throw new NotFoundError(`Permission '${permissionName}' not found`);

        await this.userPermissionRepository.removeUserPermission(targetUserId, permission._id.toString());
        return this.getUserPermissionsDetail(targetUserId);
    };
}
