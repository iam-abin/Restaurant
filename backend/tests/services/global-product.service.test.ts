import 'reflect-metadata';
import { CategoryService } from '../../src/services/category.service';
import { GlobalProductService } from '../../src/services/global-product.service';
import { MenuService } from '../../src/services/menu.service';

describe('Global Catalog & Branch Availability Overrides', () => {
    test('MenuService.updateCloseMenuItemStatus toggles branch override only without mutating MenuModel on global items', async () => {
        const menuRepository = {
            findMenuItemById: jest.fn().mockResolvedValue({
                _id: 'menu-1',
                name: 'Classic Burger',
                isGlobal: true,
                isClosed: false,
            }),
            updateMenuItem: jest.fn(),
        };
        const restaurantRepository = {
            findRestaurantForCompanyUser: jest.fn().mockResolvedValue({
                _id: 'branch-1',
                name: 'Downtown Branch',
            }),
        };
        const branchMenuOverrideRepository = {
            findOneByRestaurantAndMenu: jest.fn().mockResolvedValue(null),
            upsertOverride: jest.fn().mockResolvedValue({
                restaurantId: 'branch-1',
                menuItemId: 'menu-1',
                isClosed: true,
            }),
        };

        const menuService = new MenuService(
            menuRepository as never,
            restaurantRepository as never,
            {} as never,
            {} as never,
            {} as never,
            branchMenuOverrideRepository as never,
        );

        const result = await menuService.updateCloseMenuItemStatus('menu-1', 'branch-admin-1');

        expect(menuRepository.updateMenuItem).not.toHaveBeenCalled();
        expect(branchMenuOverrideRepository.upsertOverride).toHaveBeenCalledWith({
            restaurantId: 'branch-1',
            menuItemId: 'menu-1',
            isClosed: true,
            updatedBy: 'branch-admin-1',
        });
        expect(result?.isClosed).toBe(true);
        expect(result?.branchDisabled).toBe(true);
        expect(result?.globalDisabled).toBe(false);
    });

    test('MenuService blocks branch from enabling a product that SuperAdmin disabled globally', async () => {
        const menuRepository = {
            findMenuItemById: jest.fn().mockResolvedValue({
                _id: 'menu-1',
                name: 'Classic Burger',
                isGlobal: true,
                isClosed: true,
            }),
        };
        const restaurantRepository = {
            findRestaurantForCompanyUser: jest.fn().mockResolvedValue({
                _id: 'branch-1',
                name: 'Downtown Branch',
            }),
        };

        const menuService = new MenuService(
            menuRepository as never,
            restaurantRepository as never,
            {} as never,
            {} as never,
            {} as never,
            {} as never,
        );

        await expect(menuService.updateCloseMenuItemStatus('menu-1', 'branch-admin-1')).rejects.toThrow(
            'This product is disabled globally by Super Admin and cannot be enabled by a branch',
        );
    });

    test('MenuService.getMenu merges global disabled OR branch override disabled per branch', async () => {
        const menuRepository = {
            findMenu: jest.fn().mockResolvedValue([
                { _id: 'm1', name: 'Global Active Everywhere', isGlobal: true, isClosed: false },
                { _id: 'm2', name: 'Global Branch Disabled', isGlobal: true, isClosed: false },
                { _id: 'm3', name: 'Global HQ Disabled', isGlobal: true, isClosed: true },
            ]),
            countRestaurantMenuItems: jest.fn().mockResolvedValue(3),
        };
        const restaurantRepository = {
            findRestaurantById: jest.fn().mockResolvedValue({ _id: 'branch-1' }),
        };
        const branchMenuOverrideRepository = {
            findByRestaurantAndMenuIds: jest
                .fn()
                .mockResolvedValue([{ menuItemId: 'm2', restaurantId: 'branch-1', isClosed: true }]),
        };

        const menuService = new MenuService(
            menuRepository as never,
            restaurantRepository as never,
            {} as never,
            {} as never,
            {} as never,
            branchMenuOverrideRepository as never,
        );

        const res = await menuService.getMenu('branch-1', 1, 10);
        expect(res.menu[0]).toMatchObject({ isClosed: false, globalDisabled: false, branchDisabled: false });
        expect(res.menu[1]).toMatchObject({ isClosed: true, globalDisabled: false, branchDisabled: true });
        expect(res.menu[2]).toMatchObject({ isClosed: true, globalDisabled: true, branchDisabled: false });
    });

    test('GlobalProductService.getProductBranchStatuses computes active vs inactive branches with reasons', async () => {
        const menuRepository = {
            findMenuItemById: jest.fn().mockResolvedValue({
                _id: { toString: () => 'm1' },
                name: 'Spicy Wings',
                imageUrl: 'img.jpg',
                price: 200,
                salePrice: 180,
                isGlobal: true,
                isClosed: false,
                cuisineId: { name: 'fast food' },
            }),
        };
        const branchMenuOverrideRepository = {
            findByMenuItemId: jest
                .fn()
                .mockResolvedValue([{ restaurantId: { toString: () => 'b2' }, isClosed: true }]),
        };

        const service = new GlobalProductService(
            menuRepository as never,
            {} as never,
            {} as never,
            branchMenuOverrideRepository as never,
        );

        jest.spyOn(service as never, 'getAllBranchesSummary' as never).mockResolvedValue([
            {
                _id: { toString: () => 'b1' },
                name: 'Branch 1',
                isBlocked: false,
                addressId: { city: 'NYC', country: 'US' },
            },
            {
                _id: { toString: () => 'b2' },
                name: 'Branch 2',
                isBlocked: false,
                addressId: { city: 'LA', country: 'US' },
            },
        ] as never);

        const result = await service.getProductBranchStatuses({
            menuItemId: 'm1',
            page: 1,
            limit: 10,
        });

        expect(result.counts).toEqual({ active: 1, inactive: 1, total: 2 });
        expect(result.branches[0]).toMatchObject({
            branchId: 'b1',
            isActiveForBranch: true,
            disabledReason: null,
        });
        expect(result.branches[1]).toMatchObject({
            branchId: 'b2',
            isActiveForBranch: false,
            disabledReason: 'branch',
        });
    });

    test('CategoryService creates top-level categories and subcategories while blocking 3rd-level nesting', async () => {
        const categoryRepository = {
            findById: jest.fn(),
            findBySlugAndParent: jest.fn().mockResolvedValue(null),
            createCategory: jest.fn().mockImplementation(async (data) => ({ _id: 'cat-1', ...data })),
        };
        const categoryService = new CategoryService(categoryRepository as never);

        const createdTop = await categoryService.createCategory({ name: 'Burgers & Wraps' });
        expect(createdTop).toMatchObject({ name: 'Burgers & Wraps', slug: 'burgers-wraps', parentId: null });

        categoryRepository.findById.mockResolvedValue({
            _id: 'cat-1',
            name: 'Burgers & Wraps',
            parentId: null,
        });
        const createdSub = await categoryService.createCategory({ name: 'Veg Burgers', parentId: 'cat-1' });
        expect(createdSub).toMatchObject({ name: 'Veg Burgers', slug: 'veg-burgers', parentId: 'cat-1' });

        categoryRepository.findById.mockResolvedValue({
            _id: 'sub-1',
            name: 'Veg Burgers',
            parentId: 'cat-1',
        });
        await expect(
            categoryService.createCategory({ name: 'Crispy Veg', parentId: 'sub-1' }),
        ).rejects.toThrow('Subcategories can only be created under top-level categories');
    });
});
