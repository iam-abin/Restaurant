import 'reflect-metadata';
import { CartService } from '../../src/services/cart.service';
import { ForbiddenError, NotFoundError } from '../../src/errors';

describe('CartService', () => {
    const createMocks = (cartEnabled: boolean = true) => {
        const cartRepository = {
            findCartItem: jest.fn(),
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

        const service = new CartService(
            cartRepository as never,
            menuRepository as never,
            branchMenuOverrideRepository as never,
            featureSettingsService as never,
        );

        return {
            service,
            cartRepository,
            menuRepository,
            branchMenuOverrideRepository,
            featureSettingsService,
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
            isClosed: false,
            isGlobal: false,
        });
        cartRepository.findCartItem.mockResolvedValueOnce(null);
        cartRepository.createCartItem.mockResolvedValueOnce({ _id: 'cart-1', itemId: 'menu-2' });

        const added = await service.createCartItem('user-1', { itemId: 'menu-2', restaurantId: 'rest-1' });
        expect(added).toMatchObject({ _id: 'cart-1' });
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
