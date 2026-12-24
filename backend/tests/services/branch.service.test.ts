import 'reflect-metadata';
import { BranchService } from '../../src/services/branch.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../src/errors';
import { UserRole } from '../../src/types';

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        executeTransaction: jest.fn(async (cb: (session: unknown) => Promise<unknown>) =>
            cb({ id: 'mock-session' }),
        ),
    };
});

describe('BranchService', () => {
    const createMocks = () => {
        const companyUserRepository = {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            createCompanyUser: jest.fn(),
            updateCompanyUser: jest.fn(),
            findCompanyUsersPaginated: jest.fn(),
        };
        const addressRepository = {
            createAddress: jest.fn().mockResolvedValue({ _id: 'addr-1' }),
            updateAddressById: jest.fn(),
        };
        const restaurantRepository = {
            findBranchesPaginated: jest.fn(),
            createBranch: jest.fn().mockResolvedValue({ _id: 'branch-1' }),
            findBranchWithDetailsById: jest.fn(),
            findRestaurantForCompanyUser: jest.fn(),
            updateBranchById: jest.fn(),
        };
        const roleRepository = {
            findByName: jest.fn().mockResolvedValue({ _id: 'role-id' }),
        };
        const platformTimingRepository = {
            getDefaultTiming: jest.fn().mockResolvedValue(null),
        };
        const sessionService = {
            revokeAllUserSessions: jest.fn().mockResolvedValue(2),
        };
        const s3Helper = {
            uploadMulterFile: jest.fn().mockResolvedValue('https://cdn.example.com/branch.jpg'),
            deleteIfReplaced: jest.fn().mockResolvedValue(undefined),
        };

        const service = new BranchService(
            companyUserRepository as never,
            addressRepository as never,
            restaurantRepository as never,
            roleRepository as never,
            platformTimingRepository as never,
            sessionService as never,
            s3Helper as never,
        );

        return {
            service,
            companyUserRepository,
            addressRepository,
            restaurantRepository,
            roleRepository,
            sessionService,
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('createBranch persists address + branch inside transaction and returns populated details', async () => {
        const { service, addressRepository, restaurantRepository } = createMocks();
        restaurantRepository.findBranchWithDetailsById.mockResolvedValue({
            _id: 'branch-1',
            name: 'Indiranagar',
        });

        const result = await service.createBranch(
            {
                name: 'Indiranagar',
                phone: 9876543210,
                address: '100ft Rd',
                city: 'Bengaluru',
                country: 'India',
                deliveryTime: 25,
            },
            'admin-1',
        );

        expect(addressRepository.createAddress).toHaveBeenCalledTimes(1);
        expect(restaurantRepository.createBranch).toHaveBeenCalledWith(
            expect.objectContaining({ name: 'Indiranagar', addressId: 'addr-1', createdBy: 'admin-1' }),
            expect.any(Object),
        );
        expect(result.name).toBe('Indiranagar');
    });

    test('toggleBranchBlock toggles block status and rejects missing branches', async () => {
        const { service, restaurantRepository } = createMocks();
        restaurantRepository.findBranchWithDetailsById.mockResolvedValueOnce(null);
        await expect(service.toggleBranchBlock('missing')).rejects.toThrow(NotFoundError);

        restaurantRepository.findBranchWithDetailsById
            .mockResolvedValueOnce({ _id: 'b1', isBlocked: false })
            .mockResolvedValueOnce({ _id: 'b1', isBlocked: true });
        const res = await service.toggleBranchBlock('b1');
        expect(restaurantRepository.updateBranchById).toHaveBeenCalledWith('b1', { isBlocked: true });
        expect(res.isBlocked).toBe(true);
    });

    test('createBranchStaff prevents non-platform admins from adding branchAdmin accounts', async () => {
        const { service, restaurantRepository, companyUserRepository } = createMocks();
        restaurantRepository.findBranchWithDetailsById.mockResolvedValue({ _id: 'b1', ownerId: 'o1' });

        await expect(
            service.createBranchStaff({
                branchId: 'b1',
                dto: {
                    name: 'Manager',
                    email: 'mgr@example.com',
                    password: 'secret',
                    role: UserRole.BRANCH_ADMIN,
                },
                actor: { userId: 'ba-1', role: UserRole.BRANCH_ADMIN },
            }),
        ).rejects.toThrow(ForbiddenError);

        companyUserRepository.findByEmail.mockResolvedValueOnce({ _id: 'existing' });
        await expect(
            service.createBranchStaff({
                branchId: 'b1',
                dto: {
                    name: 'Exec',
                    email: 'dup@example.com',
                    password: 'secret',
                    role: UserRole.BRANCH_EXECUTIVE,
                },
                actor: { userId: 'sa-1', role: UserRole.SUPER_ADMIN },
            }),
        ).rejects.toThrow(BadRequestError);
    });

    test('updateBranchStaff restricts password updates to superAdmin and revokes sessions on change', async () => {
        const { service, companyUserRepository, sessionService } = createMocks();
        companyUserRepository.findById.mockResolvedValue({
            _id: 'staff-1',
            branchId: 'b1',
            role: UserRole.BRANCH_EXECUTIVE,
        });

        await expect(
            service.updateBranchStaff({
                branchId: 'b1',
                userId: 'staff-1',
                dto: { password: 'newPassword123' },
                actor: { userId: 'adm-1', role: UserRole.ADMIN },
            }),
        ).rejects.toThrow(ForbiddenError);

        companyUserRepository.updateCompanyUser.mockResolvedValueOnce({
            _id: 'staff-1',
            name: 'Updated Exec',
        });

        const updated = await service.updateBranchStaff({
            branchId: 'b1',
            userId: 'staff-1',
            dto: { name: 'Updated Exec', password: 'newPassword123' },
            actor: { userId: 'sa-1', role: UserRole.SUPER_ADMIN },
        });

        expect(companyUserRepository.updateCompanyUser).toHaveBeenCalledWith(
            'staff-1',
            expect.objectContaining({ name: 'Updated Exec', password: 'newPassword123' }),
        );
        expect(sessionService.revokeAllUserSessions).toHaveBeenCalledWith('staff-1', 'company');
        expect(updated.name).toBe('Updated Exec');
    });

    test('blocks cross-branch IDOR on updateBranch and branch staff mutations while allowing own branch', async () => {
        const { service, restaurantRepository, companyUserRepository } = createMocks();
        restaurantRepository.findRestaurantForCompanyUser.mockResolvedValue({
            _id: { toString: () => 'branch-own' },
        });

        await expect(
            service.updateBranch('branch-other', { name: 'Hijacked' }, undefined, {
                userId: 'ba-1',
                role: UserRole.BRANCH_ADMIN,
            }),
        ).rejects.toThrow(ForbiddenError);

        await expect(
            service.getBranchStaff({
                branchId: 'branch-other',
                actorUserId: 'ba-1',
                actorRole: UserRole.BRANCH_ADMIN,
                page: 1,
                limit: 10,
            }),
        ).rejects.toThrow(ForbiddenError);

        await expect(
            service.createBranchStaff({
                branchId: 'branch-other',
                dto: {
                    name: 'Rogue Exec',
                    email: 'rogue@example.com',
                    password: 'password123',
                    role: UserRole.BRANCH_EXECUTIVE,
                },
                actor: { userId: 'ba-1', role: UserRole.BRANCH_ADMIN },
            }),
        ).rejects.toThrow(ForbiddenError);

        await expect(
            service.updateBranchStaff({
                branchId: 'branch-other',
                userId: 'staff-other',
                dto: { name: 'Hijacked Staff' },
                actor: { userId: 'ba-1', role: UserRole.BRANCH_ADMIN },
            }),
        ).rejects.toThrow(ForbiddenError);

        await expect(
            service.toggleBranchStaffBlock({
                branchId: 'branch-other',
                userId: 'staff-other',
                actorUserId: 'ba-1',
                actorRole: UserRole.BRANCH_ADMIN,
            }),
        ).rejects.toThrow(ForbiddenError);

        // Own branch succeeds cleanly
        companyUserRepository.findById.mockResolvedValueOnce({
            _id: 'staff-own',
            branchId: { toString: () => 'branch-own' },
            role: UserRole.BRANCH_EXECUTIVE,
            isBlocked: false,
        });
        companyUserRepository.updateCompanyUser.mockResolvedValueOnce({
            _id: 'staff-own',
            isBlocked: true,
        });
        const ownToggle = await service.toggleBranchStaffBlock({
            branchId: 'branch-own',
            userId: 'staff-own',
            actorUserId: 'ba-1',
            actorRole: UserRole.BRANCH_ADMIN,
        });
        expect(ownToggle.isBlocked).toBe(true);
    });
});
