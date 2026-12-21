import 'reflect-metadata';
import { MenuService } from '../../src/services/menu.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../src/errors';

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        executeTransaction: jest.fn(async (cb: (session: unknown) => Promise<unknown>) =>
            cb({ id: 'mock-session' }),
        ),
    };
});

describe('MenuService', () => {
    const createMocks = () => {
        const menuRepository = {
            createMenuItem: jest.fn(),
            findMenu: jest.fn(),
            countRestaurantMenuItems: jest.fn(),
            findMenuItemById: jest.fn(),
            updateMenuItem: jest.fn(),
        };
        const restaurantRepository = {
            findRestaurantById: jest.fn(),
            findRestaurantForCompanyUser: jest.fn(),
        };
        const cuisineRepository = {
            findCuisineByName: jest.fn(),
            createCuisine: jest.fn(),
        };
        const restaurantCuisineRepository = {
            findRestaurantCuisine: jest.fn(),
            createRestaurant: jest.fn(),
        };
        const addressRepository = {
            findAddressByUserId: jest.fn(),
        };
        const branchMenuOverrideRepository = {
            findByRestaurantAndMenuIds: jest.fn().mockResolvedValue([]),
            findOneByRestaurantAndMenu: jest.fn(),
            upsertOverride: jest.fn().mockResolvedValue({}),
        };
        const s3Helper = {
            uploadMulterFile: jest.fn().mockResolvedValue('https://cdn.example.com/dish.jpg'),
            deleteIfReplaced: jest.fn().mockResolvedValue(undefined),
        };

        const service = new MenuService(
            menuRepository as never,
            restaurantRepository as never,
            cuisineRepository as never,
            restaurantCuisineRepository as never,
            addressRepository as never,
            branchMenuOverrideRepository as never,
            s3Helper as never,
        );

        return {
            service,
            menuRepository,
            restaurantRepository,
            cuisineRepository,
            restaurantCuisineRepository,
            addressRepository,
            branchMenuOverrideRepository,
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('getMenu computes combined global and branch override closed status', async () => {
        const { service, restaurantRepository, menuRepository, branchMenuOverrideRepository } = createMocks();
        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'rest-1' });
        menuRepository.findMenu.mockResolvedValue([
            { _id: { toString: () => 'm1' }, name: 'Global Pizza', isGlobal: true, isClosed: false },
            { _id: { toString: () => 'm2' }, name: 'Local Pasta', isGlobal: false, isClosed: false },
        ]);
        menuRepository.countRestaurantMenuItems.mockResolvedValue(2);
        branchMenuOverrideRepository.findByRestaurantAndMenuIds.mockResolvedValue([
            { menuItemId: { toString: () => 'm1' }, isClosed: true },
        ]);

        const res = await service.getMenu('rest-1', 1, 10);
        expect(res.menu[0]).toMatchObject({ globalDisabled: false, branchDisabled: true, isClosed: true });
        expect(res.menu[1]).toMatchObject({ globalDisabled: false, branchDisabled: false, isClosed: false });
    });

    test('updateMenuItem blocks editing global catalog items directly', async () => {
        const { service, restaurantRepository, menuRepository } = createMocks();
        restaurantRepository.findRestaurantForCompanyUser.mockResolvedValue({ _id: 'rest-1' });
        menuRepository.findMenuItemById.mockResolvedValue({ _id: 'm1', isGlobal: true });

        await expect(
            service.updateMenuItem('u1', 'm1', { name: 'Edited' }, undefined as never),
        ).rejects.toThrow(ForbiddenError);
    });

    test('updateCloseMenuItemStatus rejects toggling globally disabled items and toggles branch overrides', async () => {
        const { service, menuRepository, restaurantRepository, branchMenuOverrideRepository } = createMocks();
        menuRepository.findMenuItemById.mockResolvedValueOnce(null);
        await expect(service.updateCloseMenuItemStatus('missing', 'u1')).rejects.toThrow(NotFoundError);

        menuRepository.findMenuItemById.mockResolvedValueOnce({ _id: 'm1', isGlobal: true, isClosed: true });
        restaurantRepository.findRestaurantForCompanyUser.mockResolvedValueOnce({ _id: 'rest-1' });
        await expect(service.updateCloseMenuItemStatus('m1', 'u1')).rejects.toThrow(BadRequestError);

        menuRepository.findMenuItemById.mockResolvedValueOnce({ _id: 'm1', isGlobal: true, isClosed: false });
        restaurantRepository.findRestaurantForCompanyUser.mockResolvedValueOnce({ _id: 'rest-1' });
        branchMenuOverrideRepository.findOneByRestaurantAndMenu.mockResolvedValueOnce({ isClosed: false });

        const toggled = await service.updateCloseMenuItemStatus('m1', 'u1');
        expect(branchMenuOverrideRepository.upsertOverride).toHaveBeenCalledWith({
            restaurantId: 'rest-1',
            menuItemId: 'm1',
            isClosed: true,
            updatedBy: 'u1',
        });
        expect(toggled).toMatchObject({ branchDisabled: true, isClosed: true });
    });
});
