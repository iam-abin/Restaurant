import { autoInjectable } from 'tsyringe';
import { appConfig } from '../config/app-config';
import {
    ALL_PERMISSIONS,
    DEFAULT_LIMIT_VALUE,
    DEFAULT_PAGE_VALUE,
    DEFAULT_ROLE_PERMISSIONS,
    RBAC_CACHE_TTL_SECONDS,
    ROLE_DESCRIPTIONS,
} from '../constants';
import {
    buildRbacRoleCacheKey,
    buildRbacUserCacheKey,
    deleteCacheKeys,
    getCachedJson,
    setCachedJson,
} from '../helpers/cache.helper';
import { executeTransaction, getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import { computeEffectivePermissions, IRbacUserSummary, toRbacUserSummary } from '../utils/rbac';
import { SessionService } from './session.service';
import { ICompanyUserDocument, IPermissionDocument, IRoleDocument, IUserDocument } from '../database/models';
import {
    CompanyUserRepository,
    PermissionRepository,
    RolePermissionRepository,
    RoleRepository,
    UserPermissionEntry,
    UserPermissionRepository,
    UserRepository,
} from '../database/repositories';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors';
import {
    AuthSubjectType,
    COMPANY_USER_ROLES,
    CompanyRole,
    ICompanyUser,
    IUser,
    PermissionEffect,
    UserRole,
} from '../types';

export interface RbacSubject {
    userId: string;
    role: UserRole | string;
}

export type RbacUserSummary = IRbacUserSummary;

export interface UserPermissionsDetail {
    user: RbacUserSummary;
    rolePermissions: string[];
    userPermissions: UserPermissionEntry[];
    effectivePermissions: string[];
}

export interface CreateCompanyUserDto {
    name: string;
    email: string;
    password: string;
    phone?: number;
    role: CompanyRole;
    branchId?: string;
}

@autoInjectable()
export class RbacService {
    constructor(
        private readonly roleRepository: RoleRepository,
        private readonly permissionRepository: PermissionRepository,
        private readonly rolePermissionRepository: RolePermissionRepository,
        private readonly userPermissionRepository: UserPermissionRepository,
        private readonly userRepository: UserRepository,
        private readonly companyUserRepository: CompanyUserRepository,
        private readonly sessionService?: SessionService,
    ) {}

    /**
     * Idempotently seeds default roles, colon-separated permissions, role-permission mappings,
     * ensures company_users / user_permissions collections exist, and migrates non-customer users.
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
            if (roleName === UserRole.SUPER_ADMIN || existingMappingsCount === 0) {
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

        await this.companyUserRepository.ensureCollection();
        await this.userPermissionRepository.ensureCollection();
        await this.userRepository.migrateNonCustomersToCompanyUsers(
            roleIdByName,
            this.companyUserRepository.upsertRawCompanyUser,
        );
        await this.seedDefaultSuperAdmin(roleIdByName.get(UserRole.SUPER_ADMIN));
    };

    private seedDefaultSuperAdmin = async (superAdminRoleId?: string): Promise<void> => {
        const email = appConfig.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
        const password = appConfig.SUPER_ADMIN_PASSWORD;

        if (!email || !password) {
            throw new Error(
                'Missing required environment variables: SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set.',
            );
        }

        const existingSuperAdmin = await this.companyUserRepository.findOneByRole(UserRole.SUPER_ADMIN);
        if (existingSuperAdmin) return;

        const existingByEmail = await this.companyUserRepository.findByEmail(email);
        if (existingByEmail) return;

        const parsedPhone = appConfig.SUPER_ADMIN_PHONE ? Number(appConfig.SUPER_ADMIN_PHONE) : undefined;

        await this.companyUserRepository.createCompanyUser({
            name: appConfig.SUPER_ADMIN_NAME || 'Super Admin',
            email,
            password,
            ...(parsedPhone && !Number.isNaN(parsedPhone) ? { phone: parsedPhone } : {}),
            role: UserRole.SUPER_ADMIN,
            ...(superAdminRoleId ? { roleId: superAdminRoleId } : {}),
            isVerified: true,
            isBlocked: false,
        });
    };

    /**
     * Fetches active role-level permission names directly from DB.
     */
    public getRolePermissionsFromDb = async (roleName: UserRole | string): Promise<string[]> => {
        const cacheKey = buildRbacRoleCacheKey(roleName);
        const cached = await getCachedJson<string[]>(cacheKey);
        if (cached) return cached;

        const role = await this.roleRepository.findByName(roleName);
        if (!role) return [];
        const permissions = await this.rolePermissionRepository.findPermissionsByRoleId(role._id.toString());
        await setCachedJson(cacheKey, permissions, RBAC_CACHE_TTL_SECONDS);
        return permissions;
    };

    private getUserPermissionEntries = async (userId: string): Promise<UserPermissionEntry[]> => {
        const cacheKey = buildRbacUserCacheKey(userId);
        const cached = await getCachedJson<UserPermissionEntry[]>(cacheKey);
        if (cached) return cached;

        const entries = await this.userPermissionRepository.findByUserId(userId);
        await setCachedJson(cacheKey, entries, RBAC_CACHE_TTL_SECONDS);
        return entries;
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
        const userEntries = await this.getUserPermissionEntries(subject.userId);
        const userOverrideMap = new Map<string, PermissionEffect>(
            userEntries.map((entry) => [entry.permissionName, entry.effect]),
        );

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
            this.getUserPermissionEntries(userId),
        ]);
        return computeEffectivePermissions(rolePermissions, userEntries);
    };

    public getAllRolesWithPermissions = async (): Promise<
        Array<{ role: IRoleDocument; permissions: string[]; defaultPermissions: string[] }>
    > => {
        const roles = await this.roleRepository.findAll();
        return Promise.all(
            roles.map(async (role) => ({
                role,
                permissions: await this.rolePermissionRepository.findPermissionsByRoleId(role._id.toString()),
                defaultPermissions: DEFAULT_ROLE_PERMISSIONS[role.name as UserRole] ?? [],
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
        await deleteCacheKeys(buildRbacRoleCacheKey(role.name));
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
        await deleteCacheKeys(buildRbacRoleCacheKey(role.name));
        return this.getRolePermissionsFromDb(role.name);
    };

    public resetRolePermissionsToDefault = async (roleName: string): Promise<string[]> => {
        const role = await this.roleRepository.findByName(roleName);
        if (!role) throw new NotFoundError(`Role '${roleName}' not found`);

        const hasDefault = Object.prototype.hasOwnProperty.call(DEFAULT_ROLE_PERMISSIONS, role.name);
        if (!hasDefault) {
            throw new BadRequestError(`No default permissions defined for role '${role.name}'`);
        }

        const defaultPermissionNames = DEFAULT_ROLE_PERMISSIONS[role.name as UserRole];
        const permissionDocs = await this.permissionRepository.findByNames(defaultPermissionNames);
        const permissionIds = permissionDocs.map((doc) => doc._id.toString());

        await executeTransaction(async (session) => {
            await this.rolePermissionRepository.replaceRolePermissions(
                role._id.toString(),
                permissionIds,
                session,
            );
        });

        await deleteCacheKeys(buildRbacRoleCacheKey(role.name));
        return this.getRolePermissionsFromDb(role.name);
    };

    private resolveAccountById = async (
        targetUserId: string,
    ): Promise<{
        account: ICompanyUserDocument | IUserDocument;
        userType: AuthSubjectType;
    }> => {
        const companyUser = await this.companyUserRepository.findById(targetUserId);
        if (companyUser) {
            return { account: companyUser, userType: 'company' };
        }

        const customer = await this.userRepository.findUserById(targetUserId);
        if (customer) {
            return { account: customer, userType: 'customer' };
        }

        throw new NotFoundError('User not found');
    };

    public getUsersForRbac = async (search?: string, role?: string): Promise<RbacUserSummary[]> => {
        const isCompanyFilter = role ? COMPANY_USER_ROLES.includes(role as CompanyRole) : false;
        const isCustomerFilter = role === UserRole.USER;

        const [companyUsers, customers] = await Promise.all([
            !role || isCompanyFilter
                ? this.companyUserRepository.findAllCompanyUsers({ search, role })
                : Promise.resolve([] as ICompanyUser[]),
            !role || isCustomerFilter
                ? this.userRepository.findUsersForRbac(search)
                : Promise.resolve([] as IUser[]),
        ]);

        return [
            ...companyUsers.map((u) => toRbacUserSummary(u, 'company')),
            ...customers.map((u) => toRbacUserSummary(u, 'customer')),
        ];
    };

    public getUserPermissionsDetail = async (targetUserId: string): Promise<UserPermissionsDetail> => {
        const { account, userType } = await this.resolveAccountById(targetUserId);

        const [rolePermissions, userPermissions] = await Promise.all([
            this.getRolePermissionsFromDb(account.role),
            this.getUserPermissionEntries(targetUserId),
        ]);

        return {
            user: toRbacUserSummary(account, userType),
            rolePermissions,
            userPermissions,
            effectivePermissions: computeEffectivePermissions(rolePermissions, userPermissions),
        };
    };

    public setUserPermission = async (
        targetUserId: string,
        permissionName: string,
        effect: PermissionEffect,
        assignedBy?: string,
    ): Promise<UserPermissionsDetail> => {
        const { account, userType } = await this.resolveAccountById(targetUserId);

        if (account.role === UserRole.SUPER_ADMIN && effect === 'deny') {
            throw new BadRequestError('Cannot deny permissions on a superAdmin account');
        }

        const permission = await this.permissionRepository.findByName(permissionName);
        if (!permission) throw new NotFoundError(`Permission '${permissionName}' not found`);

        await this.userPermissionRepository.upsertUserPermission({
            userId: targetUserId,
            permissionId: permission._id.toString(),
            effect,
            userType,
            assignedBy,
        });

        await deleteCacheKeys(buildRbacUserCacheKey(targetUserId));
        return this.getUserPermissionsDetail(targetUserId);
    };

    public removeUserPermission = async (
        targetUserId: string,
        permissionName: string,
    ): Promise<UserPermissionsDetail> => {
        await this.resolveAccountById(targetUserId);

        const permission = await this.permissionRepository.findByName(permissionName);
        if (!permission) throw new NotFoundError(`Permission '${permissionName}' not found`);

        await this.userPermissionRepository.removeUserPermission(targetUserId, permission._id.toString());
        await deleteCacheKeys(buildRbacUserCacheKey(targetUserId));
        return this.getUserPermissionsDetail(targetUserId);
    };

    public createCompanyUser = async (
        dto: CreateCompanyUserDto,
        actor: { userId: string; role: UserRole },
    ): Promise<ICompanyUserDocument> => {
        if (dto.role === UserRole.SUPER_ADMIN) {
            throw new ForbiddenError('Cannot create superAdmin via API');
        }
        if (dto.role === UserRole.ADMIN && actor.role !== UserRole.SUPER_ADMIN) {
            throw new ForbiddenError('Only superAdmin can create admin accounts');
        }
        if (
            dto.role === UserRole.BRANCH_ADMIN &&
            actor.role !== UserRole.SUPER_ADMIN &&
            actor.role !== UserRole.ADMIN
        ) {
            throw new ForbiddenError('Only superAdmin or admin can create branchAdmin accounts');
        }

        const existing = await this.companyUserRepository.findByEmail(dto.email);
        if (existing) throw new BadRequestError('Company user with this email already exists');

        const roleDoc = await this.roleRepository.findByName(dto.role);
        return this.companyUserRepository.createCompanyUser({
            ...dto,
            ...(roleDoc ? { roleId: roleDoc._id.toString() } : {}),
            createdBy: actor.userId,
            isVerified: true,
            isBlocked: false,
        });
    };

    private getAllowedCompanyRoles = (actorRole: UserRole): readonly CompanyRole[] | undefined => {
        if (actorRole === UserRole.SUPER_ADMIN) return undefined;
        if (actorRole === UserRole.ADMIN) return [UserRole.BRANCH_ADMIN, UserRole.BRANCH_EXECUTIVE];
        return [UserRole.BRANCH_EXECUTIVE];
    };

    public getCompanyUsers = async (
        actorRole: UserRole,
        search?: string,
        role?: string,
    ): Promise<ICompanyUser[]> => {
        if (role && !COMPANY_USER_ROLES.includes(role as CompanyRole)) {
            throw new BadRequestError('Invalid company user role filter');
        }
        return this.companyUserRepository.findAllCompanyUsers({
            search,
            role,
            roles: this.getAllowedCompanyRoles(actorRole),
        });
    };

    public getCompanyUsersPaginated = async (options: {
        actorRole: UserRole;
        page?: number;
        limit?: number;
        search?: string;
        role?: string;
        branchId?: string;
    }): Promise<{
        companyUsers: ICompanyUser[];
        numberOfPages: number;
        totalCount: number;
        page: number;
        limit: number;
    }> => {
        const page = options.page ?? DEFAULT_PAGE_VALUE;
        const limit = options.limit ?? DEFAULT_LIMIT_VALUE;
        if (options.role && !COMPANY_USER_ROLES.includes(options.role as CompanyRole)) {
            throw new BadRequestError('Invalid company user role filter');
        }
        const allowedRoles = this.getAllowedCompanyRoles(options.actorRole);
        if (options.role && allowedRoles && !allowedRoles.includes(options.role as CompanyRole)) {
            throw new ForbiddenError('You do not have permission to view this role');
        }
        const skip = getPaginationSkipValue(page, limit);
        const { users, totalCount } = await this.companyUserRepository.findCompanyUsersPaginated({
            search: options.search,
            role: options.role,
            roles: allowedRoles,
            branchId: options.branchId,
            skip,
            limit,
        });
        return {
            companyUsers: users,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, limit),
            totalCount,
            page,
            limit,
        };
    };

    public updateCompanyUserPassword = async (
        targetUserId: string,
        password: string,
        actor: { userId: string; role: UserRole },
    ): Promise<ICompanyUserDocument> => {
        if (actor.role !== UserRole.SUPER_ADMIN) {
            throw new ForbiddenError('Only superAdmin can update company staff passwords');
        }
        const targetUser = await this.companyUserRepository.findById(targetUserId);
        if (!targetUser) throw new NotFoundError('Company staff member not found');
        if (targetUser.role === UserRole.SUPER_ADMIN) {
            throw new ForbiddenError('Cannot update password for superAdmin accounts via staff console');
        }
        const updated = await this.companyUserRepository.updateCompanyUser(targetUserId, { password });
        if (!updated) throw new NotFoundError('Company staff member not found');
        await this.sessionService?.revokeAllUserSessions(targetUserId, 'company');
        return updated;
    };
}
