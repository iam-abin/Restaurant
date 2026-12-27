import 'reflect-metadata';
import { appConfig } from '../../src/config/app-config';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from '../../src/constants';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { RbacService } from '../../src/services/rbac.service';
import { UserRole } from '../../src/types';

jest.mock('../../src/config/app-config', () => {
    const actual = jest.requireActual('../../src/config/app-config');
    return {
        ...actual,
        appConfig: {
            ...actual.appConfig,
            SUPER_ADMIN_NAME: 'Test Super Admin',
            SUPER_ADMIN_EMAIL: 'test-super@example.com',
            SUPER_ADMIN_PASSWORD: 'test-password-only',
            SUPER_ADMIN_PHONE: '9999999999',
        },
    };
});

describe('RbacService (DB-first userId -> role RBAC & Company/Customer separation)', () => {
    const createMocks = () => {
        const roleRepository = {
            findByName: jest.fn(),
            findAll: jest.fn(),
            upsertRole: jest.fn(),
        };
        const permissionRepository = {
            findByName: jest.fn(),
            findByNames: jest.fn(),
            findAll: jest.fn(),
            upsertPermission: jest.fn(),
        };
        const rolePermissionRepository = {
            findPermissionsByRoleId: jest.fn(),
            assignPermission: jest.fn(),
            removePermission: jest.fn(),
            countByRoleId: jest.fn(),
        };
        const userPermissionRepository = {
            ensureCollection: jest.fn(),
            findByUserId: jest.fn(),
            upsertUserPermission: jest.fn(),
            removeUserPermission: jest.fn(),
        };
        const userRepository = {
            findUserById: jest.fn(),
            findUsersForRbac: jest.fn(),
            migrateNonCustomersToCompanyUsers: jest.fn(),
        };
        const companyUserRepository = {
            ensureCollection: jest.fn(),
            upsertRawCompanyUser: jest.fn(),
            createCompanyUser: jest.fn(),
            findByEmail: jest.fn(),
            findOneByRole: jest.fn(),
            findById: jest.fn(),
            findAllCompanyUsers: jest.fn(),
        };

        const service = new RbacService(
            roleRepository as never,
            permissionRepository as never,
            rolePermissionRepository as never,
            userPermissionRepository as never,
            userRepository as never,
            companyUserRepository as never,
        );
        return {
            service,
            roleRepository,
            permissionRepository,
            rolePermissionRepository,
            userPermissionRepository,
            userRepository,
            companyUserRepository,
        };
    };

    test('all permission constants follow colon-separated resource:action format', () => {
        for (const permission of ALL_PERMISSIONS) {
            expect(permission).toMatch(/^[a-z_]+(:[a-z_]+)+$/);
        }
    });

    test('default role hierarchy enforces superAdmin > admin > branchAdmin > branchExecutive & user', () => {
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.SUPER_ADMIN]).toContain(PERMISSIONS.ADMIN_CREATE);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.SUPER_ADMIN]).toContain(PERMISSIONS.RBAC_MANAGE);

        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.ADMIN]).not.toContain(PERMISSIONS.ADMIN_CREATE);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.ADMIN]).not.toContain(PERMISSIONS.RBAC_MANAGE);
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.ADMIN]).toContain(PERMISSIONS.BRANCH_CREATE);

        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.BRANCH_ADMIN]).toContain(
            PERMISSIONS.BRANCH_EXECUTIVE_CREATE,
        );
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.BRANCH_EXECUTIVE]).toContain(
            PERMISSIONS.ORDER_UPDATE_STATUS,
        );
        expect(DEFAULT_ROLE_PERMISSIONS[UserRole.USER]).toContain(PERMISSIONS.CART_CREATE);
    });

    test('checks userId-level allow/deny in DB first and skips role lookup when fully resolved', async () => {
        const { service, roleRepository, userPermissionRepository } = createMocks();
        userPermissionRepository.findByUserId.mockResolvedValue([
            { permissionName: 'admin:read', effect: 'allow' },
            { permissionName: 'branch:create', effect: 'deny' },
        ]);

        await expect(
            service.hasPermissions({ userId: 'admin-1', role: UserRole.ADMIN }, ['admin:read']),
        ).resolves.toBe(true);
        expect(roleRepository.findByName).not.toHaveBeenCalled();

        await expect(
            service.hasPermissions({ userId: 'admin-1', role: UserRole.ADMIN }, ['branch:create']),
        ).resolves.toBe(false);
        expect(roleRepository.findByName).not.toHaveBeenCalled();
    });

    test('falls back to role-level DB permissions when permission is not overridden at userId level', async () => {
        const { service, roleRepository, rolePermissionRepository, userPermissionRepository } = createMocks();
        userPermissionRepository.findByUserId.mockResolvedValue([
            { permissionName: 'branch:create', effect: 'deny' },
        ]);
        roleRepository.findByName.mockResolvedValue({ _id: 'role-admin', name: UserRole.ADMIN });
        rolePermissionRepository.findPermissionsByRoleId.mockResolvedValue([
            'branch:create',
            'branch:read',
            'user:block',
        ]);

        await expect(
            service.hasPermissions({ userId: 'admin-1', role: UserRole.ADMIN }, ['branch:read']),
        ).resolves.toBe(true);
        await expect(
            service.hasPermissions({ userId: 'admin-1', role: UserRole.ADMIN }, ['branch:create']),
        ).resolves.toBe(false);
        await expect(
            service.hasPermissions(
                { userId: 'admin-1', role: UserRole.ADMIN },
                ['branch:read', 'branch:create'],
                'any',
            ),
        ).resolves.toBe(true);
    });

    test('getUsersForRbac merges company_users and customers without mixing collections', async () => {
        const { service, companyUserRepository, userRepository } = createMocks();
        companyUserRepository.findAllCompanyUsers.mockResolvedValue([
            {
                _id: 'c1',
                name: 'Admin 1',
                email: 'a1@co.com',
                role: UserRole.ADMIN,
                isBlocked: false,
                isVerified: true,
            },
        ]);
        userRepository.findUsersForRbac.mockResolvedValue([
            {
                _id: 'u1',
                name: 'Cust 1',
                email: 'u1@gmail.com',
                role: UserRole.USER,
                isBlocked: false,
                isVerified: true,
            },
        ]);

        const all = await service.getUsersForRbac();
        expect(all).toHaveLength(2);
        expect(all[0]).toMatchObject({ _id: 'c1', userType: 'company', role: UserRole.ADMIN });
        expect(all[1]).toMatchObject({ _id: 'u1', userType: 'customer', role: UserRole.USER });

        const onlyAdmins = await service.getUsersForRbac(undefined, UserRole.ADMIN);
        expect(onlyAdmins).toHaveLength(1);
    });

    test('createCompanyUser enforces superAdmin > admin > branchAdmin hierarchy', async () => {
        const { service, companyUserRepository, roleRepository } = createMocks();
        companyUserRepository.findByEmail.mockResolvedValue(null);
        roleRepository.findByName.mockResolvedValue({ _id: 'r-admin', name: UserRole.ADMIN });
        companyUserRepository.createCompanyUser.mockResolvedValue({ _id: 'new-admin', role: UserRole.ADMIN });

        await expect(
            service.createCompanyUser(
                { name: 'Admin 2', email: 'a2@co.com', password: 'secret', role: UserRole.ADMIN },
                { userId: 'admin-1', role: UserRole.ADMIN },
            ),
        ).rejects.toThrow('Only superAdmin can create admin accounts');

        await expect(
            service.createCompanyUser(
                { name: 'Admin 2', email: 'a2@co.com', password: 'secret', role: UserRole.ADMIN },
                { userId: 'super-1', role: UserRole.SUPER_ADMIN },
            ),
        ).resolves.toMatchObject({ _id: 'new-admin' });
    });

    test('setUserPermission resolves company user and forbids denying permissions on superAdmin', async () => {
        const { service, companyUserRepository } = createMocks();
        companyUserRepository.findById.mockResolvedValue({
            _id: 'super-1',
            name: 'Super',
            email: 'super@test.com',
            role: UserRole.SUPER_ADMIN,
        });

        await expect(service.setUserPermission('super-1', PERMISSIONS.RBAC_MANAGE, 'deny')).rejects.toThrow(
            'Cannot deny permissions on a superAdmin account',
        );
    });

    test('seedRolesAndPermissions initializes collections and migrates non-customers to company_users', async () => {
        const {
            service,
            roleRepository,
            permissionRepository,
            rolePermissionRepository,
            userPermissionRepository,
            userRepository,
            companyUserRepository,
        } = createMocks();
        permissionRepository.findByNames.mockResolvedValue(
            ALL_PERMISSIONS.map((name, index) => ({ _id: `perm-${index}`, name })),
        );
        roleRepository.upsertRole.mockImplementation(async (data) => ({
            _id: `role-${data.name}`,
            ...data,
        }));
        rolePermissionRepository.countByRoleId.mockResolvedValue(0);
        companyUserRepository.findOneByRole.mockResolvedValue(null);
        companyUserRepository.findByEmail.mockResolvedValue(null);

        await service.seedRolesAndPermissions();

        expect(permissionRepository.upsertPermission).toHaveBeenCalledTimes(ALL_PERMISSIONS.length);
        expect(roleRepository.upsertRole).toHaveBeenCalledTimes(Object.values(UserRole).length);
        expect(rolePermissionRepository.assignPermission).toHaveBeenCalled();
        expect(companyUserRepository.ensureCollection).toHaveBeenCalledTimes(1);
        expect(userPermissionRepository.ensureCollection).toHaveBeenCalledTimes(1);
        expect(userRepository.migrateNonCustomersToCompanyUsers).toHaveBeenCalledTimes(1);
        expect(companyUserRepository.createCompanyUser).toHaveBeenCalledWith(
            expect.objectContaining({
                role: UserRole.SUPER_ADMIN,
                email: 'test-super@example.com',
                isVerified: true,
                isBlocked: false,
            }),
        );
    });

    test('seedRolesAndPermissions throws error when SUPER_ADMIN_EMAIL or SUPER_ADMIN_PASSWORD is missing', async () => {
        const { service, roleRepository, permissionRepository, rolePermissionRepository } = createMocks();
        permissionRepository.findByNames.mockResolvedValue(
            ALL_PERMISSIONS.map((name, index) => ({ _id: `perm-${index}`, name })),
        );
        roleRepository.upsertRole.mockImplementation(async (data) => ({
            _id: `role-${data.name}`,
            ...data,
        }));
        rolePermissionRepository.countByRoleId.mockResolvedValue(0);

        const mutableConfig = appConfig as {
            SUPER_ADMIN_EMAIL: string;
            SUPER_ADMIN_PASSWORD: string;
        };
        const originalEmail = mutableConfig.SUPER_ADMIN_EMAIL;
        mutableConfig.SUPER_ADMIN_EMAIL = '';

        await expect(service.seedRolesAndPermissions()).rejects.toThrow(
            'Missing required environment variables: SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set.',
        );

        mutableConfig.SUPER_ADMIN_EMAIL = originalEmail;
    });

    test('seedRolesAndPermissions syncs newly added permissions to superAdmin even when already seeded', async () => {
        const {
            service,
            roleRepository,
            permissionRepository,
            rolePermissionRepository,
            userPermissionRepository,
            userRepository,
            companyUserRepository,
        } = createMocks();
        permissionRepository.findByNames.mockResolvedValue(
            ALL_PERMISSIONS.map((name, index) => ({ _id: `perm-${index}`, name })),
        );
        roleRepository.upsertRole.mockImplementation(async (data) => ({
            _id: `role-${data.name}`,
            ...data,
        }));
        // Simulate an already-seeded database where every role already has mappings
        rolePermissionRepository.countByRoleId.mockResolvedValue(5);
        companyUserRepository.findOneByRole.mockResolvedValue({ _id: 'existing-super' });

        await service.seedRolesAndPermissions();

        const superAdminCalls = rolePermissionRepository.assignPermission.mock.calls.filter(
            ([roleId]) => roleId === `role-${UserRole.SUPER_ADMIN}`,
        );
        const nonSuperAdminCalls = rolePermissionRepository.assignPermission.mock.calls.filter(
            ([roleId]) => roleId !== `role-${UserRole.SUPER_ADMIN}`,
        );

        expect(superAdminCalls).toHaveLength(ALL_PERMISSIONS.length);
        expect(nonSuperAdminCalls).toHaveLength(0);
        expect(userPermissionRepository.ensureCollection).toHaveBeenCalledTimes(1);
        expect(userRepository.migrateNonCustomersToCompanyUsers).toHaveBeenCalledTimes(1);
    });

    test('caches role/user permissions in Redis and invalidates keys on role or user mutations', async () => {
        const getOrSetSpy = jest
            .spyOn(cacheHelper, 'getOrSetCachedJson')
            .mockResolvedValueOnce([{ permissionName: 'branch:read', effect: 'allow' }])
            .mockResolvedValueOnce(['order:read_branch']);
        const delSpy = jest.spyOn(cacheHelper, 'deleteCacheKeys').mockResolvedValue(undefined);

        const {
            service,
            roleRepository,
            permissionRepository,
            rolePermissionRepository,
            userPermissionRepository,
            companyUserRepository,
        } = createMocks();

        await expect(
            service.hasPermissions({ userId: 'exec-1', role: UserRole.BRANCH_EXECUTIVE }, [
                'branch:read',
                'order:read_branch',
            ]),
        ).resolves.toBe(true);
        expect(userPermissionRepository.findByUserId).not.toHaveBeenCalled();
        expect(roleRepository.findByName).not.toHaveBeenCalled();

        getOrSetSpy.mockImplementation(async (_key: string, _ttl: number, fetcher: () => Promise<unknown>) =>
            fetcher(),
        );
        roleRepository.findByName.mockResolvedValue({ _id: 'r-admin', name: UserRole.ADMIN });
        permissionRepository.findByName.mockResolvedValue({ _id: 'p-1', name: 'branch:create' });
        rolePermissionRepository.findPermissionsByRoleId.mockResolvedValue(['branch:create']);

        await service.assignPermissionToRole(UserRole.ADMIN, 'branch:create');
        expect(delSpy).toHaveBeenCalledWith('cache:rbac:role:admin');
        expect(getOrSetSpy).toHaveBeenCalledWith(
            'cache:rbac:role:admin',
            300,
            expect.any(Function),
            expect.objectContaining({ shouldCache: expect.any(Function) }),
        );

        companyUserRepository.findById.mockResolvedValue({
            _id: 'u-staff',
            name: 'Staff',
            email: 's@co.com',
            role: UserRole.BRANCH_EXECUTIVE,
            isBlocked: false,
            isVerified: true,
        });
        userPermissionRepository.findByUserId.mockResolvedValue([
            { permissionName: 'branch:create', effect: 'deny' },
        ]);

        await service.setUserPermission('u-staff', 'branch:create', 'deny', 'sa-1');
        expect(delSpy).toHaveBeenCalledWith('cache:rbac:user:u-staff');
        expect(getOrSetSpy).toHaveBeenCalledWith('cache:rbac:user:u-staff', 300, expect.any(Function));

        getOrSetSpy.mockRestore();
        delSpy.mockRestore();
    });
});
