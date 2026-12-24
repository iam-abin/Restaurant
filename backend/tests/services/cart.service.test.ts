import 'reflect-metadata';
import { CartService } from '../../src/services/cart.service';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../src/errors';

describe('CartService', () => {
    const createMocks = (cartEnabled: boolean = true) => {
        const cartRepository = {
            findCartItem: jest.fn(),
            findOtherBranchCartItem: jest.fn().mockResolvedValue(null),
            createCartItem: jest.fn(),
            findCartItemsByRestaurant: jest.fn(),
            findCartItemById: jest.fn(),
            updateCartItem: jest.fn(),
            deleteCartItemById: jest.fn(),
            deleteAllCartItems: jest.fn(),
        };
        const menuRepository = {
            findMenuItemById: jest.fn(),
        };
        const branchMenuOverrideRepository = {
            findOneByRestaurantAndMenu: jest.fn().mockResolvedValue(null),
        };
        const featureSettingsService = {
            getEffectiveBranchFeaturesForCustomer: jest.fn().mockResolvedValue({
                effectiveFeatures: {
                    checkoutEnabled: true,
                    cartEnabled,
                    paymentMethods: { stripe: true, cod: true },
                    ratingsEnabled: true,
                },
            }),
        };
        const restaurantRepository = {
            findRestaurantById: jest.fn().mockResolvedValue({ _id: 'rest-1', isBlocked: false }),
        };

        const service = new CartService(
            cartRepository as never,
            menuRepository as never,
            branchMenuOverrideRepository as never,
            featureSettingsService as never,
            restaurantRepository as never,
        );

        return {
            service,
            cartRepository,
            menuRepository,
            branchMenuOverrideRepository,
            featureSettingsService,
            restaurantRepository,
        };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('createCartItem rejects when cart feature is disabled for the branch', async () => {
        const { service } = createMocks(false);
        await expect(
            service.createCartItem('user-1', { itemId: 'menu-1', restaurantId: 'rest-1' }),
        ).rejects.toThrow(/Cart & ordering is currently disabled/i);
    });

    test('createCartItem enforces menu existence, availability, branch overrides, and duplicates', async () => {
        const { service, menuRepository, branchMenuOverrideRepository, cartRepository } = createMocks();
        menuRepository.findMenuItemById.mockResolvedValueOnce(null);
        await expect(
            service.createCartItem('user-1', { itemId: 'menu-1', restaurantId: 'rest-1' }),
        ).rejects.toThrow(NotFoundError);

        menuRepository.findMenuItemById.mockResolvedValueOnce({
            _id: 'menu-1',
            isClosed: false,
            isGlobal: true,
        });
        branchMenuOverrideRepository.findOneByRestaurantAndMenu.mockResolvedValueOnce({ isClosed: true });
        await expect(
            service.createCartItem('user-1', { itemId: 'menu-1', restaurantId: 'rest-1' }),
        ).rejects.toThrow(/unavailable at this branch/i);

        menuRepository.findMenuItemById.mockResolvedValueOnce({
            _id: 'menu-2',
            restaurantId: { toString: () => 'rest-other' },
            isClosed: false,
            isGlobal: false,
        });
        await expect(
            service.createCartItem('user-1', { itemId: 'menu-2', restaurantId: 'rest-1' }),
        ).rejects.toThrow(/does not belong to this branch/i);

        menuRepository.findMenuItemById.mockResolvedValueOnce({
            _id: 'menu-2',
            restaurantId: { toString: () => 'rest-1' },
            isClosed: false,
            isGlobal: false,
        });
        cartRepository.findCartItem.mockResolvedValueOnce(null);
        cartRepository.createCartItem.mockResolvedValueOnce({ _id: 'cart-1', itemId: 'menu-2' });

        const added = await service.createCartItem('user-1', { itemId: 'menu-2', restaurantId: 'rest-1' });
        expect(added).toMatchObject({ _id: 'cart-1' });
    });

    test('createCartItem blocks missing or blocked branches', async () => {
        const { service, restaurantRepository } = createMocks();
        restaurantRepository.findRestaurantById.mockResolvedValueOnce(null);
        await expect(
            service.createCartItem('user-1', { itemId: 'menu-1', restaurantId: 'rest-missing' }),
        ).rejects.toThrow(NotFoundError);

        restaurantRepository.findRestaurantById.mockResolvedValueOnce({
            _id: 'rest-blocked',
            isBlocked: true,
        });
        await expect(
            service.createCartItem('user-1', { itemId: 'menu-1', restaurantId: 'rest-blocked' }),
        ).rejects.toThrow(BadRequestError);
    });

    test('createCartItem rejects adding an item when cart has items from another branch', async () => {
        const { service, cartRepository, menuRepository } = createMocks();
        menuRepository.findMenuItemById.mockResolvedValueOnce({
            _id: 'menu-1',
            isGlobal: false,
            restaurantId: 'rest-2',
            isClosed: false,
        });
        cartRepository.findOtherBranchCartItem.mockResolvedValueOnce({
            _id: 'cart-existing',
            restaurantId: 'rest-1',
        });

        await expect(
            service.createCartItem('user-1', { itemId: 'menu-1', restaurantId: 'rest-2' }),
        ).rejects.toThrow(/clear your cart/i);
        expect(cartRepository.createCartItem).not.toHaveBeenCalled();
    });

    test('getCartItemsByRestaurant calculates MRP and payable summaries cleanly', async () => {
        const { service, cartRepository } = createMocks();
        const items = [
            { _id: 'c1', quantity: 2, itemId: { price: 150, salePrice: 120 } },
            { _id: 'c2', quantity: 1, itemId: { price: 100 } },
        ];
        cartRepository.findCartItemsByRestaurant.mockResolvedValueOnce(items).mockResolvedValueOnce(items);

        const result = await service.getCartItemsByRestaurant({
            userId: 'user-1',
            restaurantId: 'rest-1',
            page: 1,
            limit: 10,
        });

        expect(result.summary).toEqual({
            mrpTotal: 400,
            payableTotal: 340,
            totalQuantity: 3,
        });
        expect(result.numberOfPages).toBe(1);
    });

    test('updateItemQuantity and removeCartItem enforce cart ownership', async () => {
        const { service, cartRepository } = createMocks();
        cartRepository.findCartItemById.mockResolvedValueOnce({
            _id: 'cart-1',
            userId: { _id: { toString: () => 'other-user' } },
        });

        await expect(service.updateItemQuantity('user-1', 'cart-1', 3)).rejects.toThrow(ForbiddenError);

        cartRepository.findCartItemById.mockResolvedValueOnce({
            _id: 'cart-1',
            userId: { _id: { toString: () => 'user-1' } },
        });
        await service.removeCartItem('cart-1', 'user-1');
        expect(cartRepository.deleteCartItemById).toHaveBeenCalledWith('cart-1');

        const clearRes = await service.removeCartItems('user-1');
        expect(clearRes).toEqual({ deleted: true });
        expect(cartRepository.deleteAllCartItems).toHaveBeenCalledWith('user-1');
    });
});
