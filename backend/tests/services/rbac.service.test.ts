import 'reflect-metadata';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from '../../src/constants';
import { RbacService } from '../../src/services/rbac.service';
import { UserRole } from '../../src/types';

describe('RbacService (DB-first userId -> role RBAC)', () => {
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
            migrateLegacyRolesAndBackfillRoleIds: jest.fn(),
        };

        const service = new RbacService(
            roleRepository as never,
            permissionRepository as never,
            rolePermissionRepository as never,
            userPermissionRepository as never,
            userRepository as never,
        );
        return {
            service,
            roleRepository,
            permissionRepository,
            rolePermissionRepository,
            userPermissionRepository,
            userRepository,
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

        // admin1 has 'branch:create' denied at userId level, but inherits 'branch:read' from admin role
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

    test('setUserPermission forbids denying permissions on superAdmin', async () => {
        const { service, userRepository } = createMocks();
        userRepository.findUserById.mockResolvedValue({
            _id: 'super-1',
            name: 'Super',
            email: 'super@test.com',
            role: UserRole.SUPER_ADMIN,
        });

        await expect(service.setUserPermission('super-1', PERMISSIONS.RBAC_MANAGE, 'deny')).rejects.toThrow(
            'Cannot deny permissions on a superAdmin account',
        );
    });

    test('removePermissionFromRole forbids removing permissions from superAdmin', async () => {
        const { service, roleRepository } = createMocks();
        roleRepository.findByName.mockResolvedValueOnce({ _id: 'r-super', name: UserRole.SUPER_ADMIN });

        await expect(
            service.removePermissionFromRole(UserRole.SUPER_ADMIN, PERMISSIONS.ADMIN_CREATE),
        ).rejects.toThrow('Cannot remove permissions from superAdmin role');
    });

    test('seedRolesAndPermissions upserts roles, permissions, and mappings when empty', async () => {
        const {
            service,
            roleRepository,
            permissionRepository,
            rolePermissionRepository,
            userPermissionRepository,
            userRepository,
        } = createMocks();
        permissionRepository.findByNames.mockResolvedValue(
            ALL_PERMISSIONS.map((name, index) => ({ _id: `perm-${index}`, name })),
        );
        roleRepository.upsertRole.mockImplementation(async (data) => ({
            _id: `role-${data.name}`,
            ...data,
        }));
        rolePermissionRepository.countByRoleId.mockResolvedValue(0);

        await service.seedRolesAndPermissions();

        expect(permissionRepository.upsertPermission).toHaveBeenCalledTimes(ALL_PERMISSIONS.length);
        expect(roleRepository.upsertRole).toHaveBeenCalledTimes(Object.values(UserRole).length);
        expect(rolePermissionRepository.assignPermission).toHaveBeenCalled();
        expect(userPermissionRepository.ensureCollection).toHaveBeenCalledTimes(1);
        expect(userRepository.migrateLegacyRolesAndBackfillRoleIds).toHaveBeenCalledTimes(1);
    });
});
