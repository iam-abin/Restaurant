import 'reflect-metadata';
import { DEFAULT_WEEKLY_TIMING } from '../../src/constants';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { RestaurantService } from '../../src/services/restaurant.service';

describe('RestaurantService Redis Caching', () => {
    const createMocks = () => {
        const companyUserRepository = { updateCompanyUser: jest.fn() };
        const addressRepository = { updateAddress: jest.fn(), updateAddressById: jest.fn() };
        const restaurantRepository = {
            findRestaurantById: jest.fn(),
            findRestaurantForCompanyUser: jest.fn(),
            findRestaurants: jest.fn(),
            countRestaurants: jest.fn(),
            updateBranchById: jest.fn(),
        };
        const restaurantCuisineRepository = { findRestaurantCuisines: jest.fn() };
        const ratingRepository = {
            findRestaurantRating: jest.fn(),
            countRestaurantRatings: jest.fn(),
            findUserRating: jest.fn(),
        };
        const cartRepository = { countCartItems: jest.fn() };
        const platformTimingRepository = { getDefaultTiming: jest.fn() };

        const service = new RestaurantService(
            companyUserRepository as never,
            addressRepository as never,
            restaurantRepository as never,
            restaurantCuisineRepository as never,
            ratingRepository as never,
            cartRepository as never,
            platformTimingRepository as never,
        );

        return {
            service,
            restaurantRepository,
            restaurantCuisineRepository,
            ratingRepository,
            cartRepository,
            platformTimingRepository,
        };
    };

    test('caches shared branch details while always reading live user rating and cart count', async () => {
        const cachedShared = {
            restaurant: { _id: 'rest-1', name: 'Downtown Branch', usesDefaultTiming: true },
            restaurantCuisines: [{ _id: 'rc-1' }],
            restaurantRating: 4.5,
            restaurantRatingsCount: 12,
            defaultWeeklyTiming: DEFAULT_WEEKLY_TIMING,
        };
        const getSpy = jest.spyOn(cacheHelper, 'getCachedJson').mockResolvedValueOnce(cachedShared);

        const { service, restaurantRepository, ratingRepository, cartRepository } = createMocks();
        ratingRepository.findUserRating.mockResolvedValueOnce({ rating: 5 });
        cartRepository.countCartItems.mockResolvedValueOnce(3);

        const result = await service.getARestaurant('rest-1', 'user-42');

        expect(restaurantRepository.findRestaurantById).not.toHaveBeenCalled();
        expect(ratingRepository.findUserRating).toHaveBeenCalledWith('rest-1', 'user-42');
        expect(cartRepository.countCartItems).toHaveBeenCalledWith('rest-1', 'user-42');
        expect(result?.restaurantRating).toBe(4.5);
        expect(result?.myRating).toBe(5);
        expect(result?.cartItemsCount).toBe(3);

        getSpy.mockRestore();
    });

    test('caches paginated public restaurant lists', async () => {
        const cachedList = { restaurants: [{ _id: 'r1' }], numberOfPages: 2 };
        const getSpy = jest.spyOn(cacheHelper, 'getCachedJson').mockResolvedValueOnce(cachedList);
        const setSpy = jest.spyOn(cacheHelper, 'setCachedJson').mockResolvedValue(undefined);

        const { service, restaurantRepository } = createMocks();
        await expect(service.getRestaurants(1, 6)).resolves.toEqual(cachedList);
        expect(restaurantRepository.findRestaurants).not.toHaveBeenCalled();

        getSpy.mockResolvedValueOnce(null);
        restaurantRepository.findRestaurants.mockResolvedValueOnce([{ _id: 'r2' }]);
        restaurantRepository.countRestaurants.mockResolvedValueOnce(1);
        await service.getRestaurants(2, 6);
        expect(setSpy).toHaveBeenCalledWith(
            'cache:restaurants:list:p:2:l:6',
            { restaurants: [{ _id: 'r2' }], numberOfPages: 1 },
            300,
        );

        getSpy.mockRestore();
        setSpy.mockRestore();
    });
});
