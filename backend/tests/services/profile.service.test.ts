import 'reflect-metadata';
import { ProfileService } from '../../src/services/profile.service';

describe('ProfileService (SuperAdmin Customer Management)', () => {
    const createMocks = () => {
        const profileRepository = {
            findCustomersAdminPaginated: jest.fn(),
            findCustomerAdminById: jest.fn(),
            findCustomerOrdersPaginated: jest.fn(),
            updateProfile: jest.fn(),
        };
        const addressRepository = {
            updateAddress: jest.fn(),
        };
        const userRepository = {
            findUserById: jest.fn(),
            updateUser: jest.fn(),
        };

        const service = new ProfileService(
            profileRepository as never,
            addressRepository as never,
            userRepository as never,
        );

        return { service, profileRepository, addressRepository, userRepository };
    };

    test('getCustomersAdminPaginated forwards branchId/status/search and computes numberOfPages', async () => {
        const { service, profileRepository } = createMocks();
        profileRepository.findCustomersAdminPaginated.mockResolvedValue({
            customers: [{ _id: 'c1', name: 'John Doe', totalOrders: 3, totalSpent: 750 }],
            totalCount: 23,
            summary: {
                totalCustomers: 30,
                activeCustomers: 28,
                blockedCustomers: 2,
                verifiedCustomers: 25,
            },
        });

        const result = await service.getCustomersAdminPaginated({
            page: 2,
            limit: 10,
            search: 'john',
            branchId: 'branch-1',
            status: 'active',
        });

        expect(profileRepository.findCustomersAdminPaginated).toHaveBeenCalledWith({
            search: 'john',
            branchId: 'branch-1',
            status: 'active',
            skip: 10,
            limit: 10,
        });
        expect(result.numberOfPages).toBe(3);
        expect(result.totalCount).toBe(23);
        expect(result.summary.activeCustomers).toBe(28);
    });

    test('getCustomerOrdersAdminPaginated throws NotFoundError if customer does not exist', async () => {
        const { service, profileRepository } = createMocks();
        profileRepository.findCustomerAdminById.mockResolvedValue(null);

        await expect(
            service.getCustomerOrdersAdminPaginated({
                userId: 'missing-id',
                page: 1,
                limit: 5,
            }),
        ).rejects.toThrow('Customer not found');
    });

    test('getCustomerOrdersAdminPaginated returns customer summary and paginated branch orders', async () => {
        const { service, profileRepository } = createMocks();
        profileRepository.findCustomerAdminById.mockResolvedValue({ _id: 'c1', name: 'Jane' });
        profileRepository.findCustomerOrdersPaginated.mockResolvedValue({
            orders: [{ _id: 'o1', totalAmount: 450, status: 'delivered', itemsCount: 2 }],
            totalCount: 7,
        });

        const res = await service.getCustomerOrdersAdminPaginated({
            userId: 'c1',
            branchId: 'branch-1',
            page: 2,
            limit: 5,
        });

        expect(profileRepository.findCustomerOrdersPaginated).toHaveBeenCalledWith({
            userId: 'c1',
            branchId: 'branch-1',
            skip: 5,
            limit: 5,
        });
        expect(res.numberOfPages).toBe(2);
        expect(res.totalCount).toBe(7);
        expect(res.orders).toHaveLength(1);
    });
});
