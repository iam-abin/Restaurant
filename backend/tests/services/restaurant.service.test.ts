import 'reflect-metadata';
import { BranchService } from '../../src/services/branch.service';
import { UserRole } from '../../src/types';

describe('BranchService (Branches & Branch Staff Management)', () => {
    const createMocks = () => {
        const companyUserRepository = {
            findByEmail: jest.fn(),
            findById: jest.fn(),
            createCompanyUser: jest.fn(),
            updateCompanyUser: jest.fn(),
            findCompanyUsersPaginated: jest.fn(),
        };
        const addressRepository = {
            createAddress: jest.fn(),
            findAddressByUserId: jest.fn(),
            updateAddress: jest.fn(),
            updateAddressById: jest.fn(),
        };
        const restaurantRepository = {
            findBranchesPaginated: jest.fn(),
            findBranchWithDetailsById: jest.fn(),
            createBranch: jest.fn(),
            updateBranchById: jest.fn(),
        };
        const roleRepository = {
            findByName: jest.fn(),
        };
        const platformTimingRepository = {
            getDefaultTiming: jest.fn().mockResolvedValue(null),
        };

        const service = new BranchService(
            companyUserRepository as never,
            addressRepository as never,
            restaurantRepository as never,
            roleRepository as never,
            platformTimingRepository as never,
        );

        return {
            service,
            companyUserRepository,
            addressRepository,
            restaurantRepository,
            roleRepository,
            platformTimingRepository,
        };
    };

    test('getBranchesPaginated calculates skip and total numberOfPages from backend count', async () => {
        const { service, restaurantRepository } = createMocks();
        restaurantRepository.findBranchesPaginated.mockResolvedValue({
            branches: [{ _id: 'b1', name: 'Downtown', isBlocked: false }],
            totalCount: 12,
        });

        const result = await service.getBranchesPaginated({
            page: 2,
            limit: 5,
            search: 'down',
            status: 'active',
        });

        expect(restaurantRepository.findBranchesPaginated).toHaveBeenCalledWith({
            search: 'down',
            status: 'active',
            skip: 5,
            limit: 5,
        });
        expect(result.numberOfPages).toBe(3);
        expect(result.totalCount).toBe(12);
        expect(result.page).toBe(2);
        expect(result.restaurants).toHaveLength(1);
    });

    test('getBranchStaff enforces role filter and returns paginated staff and role counts', async () => {
        const { service, restaurantRepository, companyUserRepository } = createMocks();
        restaurantRepository.findBranchWithDetailsById.mockResolvedValue({
            _id: 'branch-1',
            name: 'Restro Flagship',
            isBlocked: false,
            staffCounts: { branchAdmins: 1, branchExecutives: 2, totalStaff: 3 },
        });
        companyUserRepository.findCompanyUsersPaginated.mockResolvedValue({
            users: [{ _id: 's1', name: 'Manager 1', role: UserRole.BRANCH_ADMIN }],
            totalCount: 1,
            countsByRole: { [UserRole.BRANCH_ADMIN]: 1, [UserRole.BRANCH_EXECUTIVE]: 2 },
        });

        const res = await service.getBranchStaff({
            branchId: 'branch-1',
            actorRole: UserRole.SUPER_ADMIN,
            page: 1,
            limit: 5,
            role: UserRole.BRANCH_ADMIN,
        });

        expect(res.totalCount).toBe(1);
        expect(res.numberOfPages).toBe(1);
        expect(res.counts).toEqual({ branchAdmins: 1, branchExecutives: 2 });
        expect(companyUserRepository.findCompanyUsersPaginated).toHaveBeenCalledWith(
            expect.objectContaining({
                branchId: 'branch-1',
                role: UserRole.BRANCH_ADMIN,
                skip: 0,
                limit: 5,
            }),
        );
    });

    test('createBranchStaff enforces hierarchy and links first branchAdmin as ownerId if unset', async () => {
        const { service, restaurantRepository, companyUserRepository, roleRepository } = createMocks();
        restaurantRepository.findBranchWithDetailsById.mockResolvedValue({
            _id: 'branch-1',
            name: 'Restro Central',
            ownerId: null,
            isBlocked: false,
        });
        companyUserRepository.findByEmail.mockResolvedValue(null);
        roleRepository.findByName.mockResolvedValue({ _id: 'role-ba', name: UserRole.BRANCH_ADMIN });
        companyUserRepository.createCompanyUser.mockResolvedValue({
            _id: 'ba-1',
            name: 'Alice',
            role: UserRole.BRANCH_ADMIN,
            branchId: 'branch-1',
        });

        await expect(
            service.createBranchStaff({
                branchId: 'branch-1',
                dto: {
                    name: 'Alice',
                    email: 'alice@restro.com',
                    password: 'secret',
                    role: UserRole.BRANCH_ADMIN,
                },
                actor: { userId: 'exec-1', role: UserRole.BRANCH_EXECUTIVE },
            }),
        ).rejects.toThrow('Only superAdmin or admin can add branchAdmin staff');

        const created = await service.createBranchStaff({
            branchId: 'branch-1',
            dto: {
                name: 'Alice',
                email: 'alice@restro.com',
                password: 'secret',
                role: UserRole.BRANCH_ADMIN,
            },
            actor: { userId: 'super-1', role: UserRole.SUPER_ADMIN },
        });

        expect(created._id).toBe('ba-1');
        expect(restaurantRepository.updateBranchById).toHaveBeenCalledWith('branch-1', {
            ownerId: 'ba-1',
        });
    });

    test('toggleBranchStaffBlock verifies staff belongs to the branch', async () => {
        const { service, companyUserRepository } = createMocks();
        companyUserRepository.findById.mockResolvedValue({
            _id: 'staff-1',
            branchId: 'other-branch',
            role: UserRole.BRANCH_EXECUTIVE,
            isBlocked: false,
        });

        await expect(
            service.toggleBranchStaffBlock({
                branchId: 'branch-1',
                userId: 'staff-1',
                actorRole: UserRole.SUPER_ADMIN,
            }),
        ).rejects.toThrow('Staff member not found under this branch');
    });
});
