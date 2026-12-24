import 'reflect-metadata';
import * as cacheHelper from '../../src/helpers/cache.helper';
import { CuisineService } from '../../src/services/cuisine.service';

describe('CuisineService', () => {
    const createMocks = () => {
        const cuisineRepository = {
            findCuisines: jest.fn(),
            searchCuisinesByName: jest.fn(),
        };
        const service = new CuisineService(cuisineRepository as never);
        return { service, cuisineRepository };
    };

    test('searchCuisines queries top 5 when searchText is empty or searches by name when provided', async () => {
        const { service, cuisineRepository } = createMocks();
        cuisineRepository.findCuisines.mockResolvedValueOnce([{ _id: 'c1', name: 'Italian' }]);
        cuisineRepository.searchCuisinesByName.mockResolvedValueOnce([{ _id: 'c2', name: 'Indian' }]);

        const defaultList = await service.searchCuisines('');
        expect(cuisineRepository.findCuisines).toHaveBeenCalledWith(5);
        expect(defaultList).toHaveLength(1);

        const searched = await service.searchCuisines('Ind');
        expect(cuisineRepository.searchCuisinesByName).toHaveBeenCalledWith('Ind', 5);
        expect(searched[0].name).toBe('Indian');
    });

    test('getCuisines returns all cuisines', async () => {
        const { service, cuisineRepository } = createMocks();
        cuisineRepository.findCuisines.mockResolvedValueOnce([{ _id: 'c1' }, { _id: 'c2' }]);

        const res = await service.getCuisines();
        expect(cuisineRepository.findCuisines).toHaveBeenCalledWith();
        expect(res).toHaveLength(2);
    });

    test('uses Redis cache for getCuisines when available and populates on miss', async () => {
        const cached = [{ _id: 'c-cached', name: 'Thai' }];
        const getSpy = jest.spyOn(cacheHelper, 'getCachedJson').mockResolvedValueOnce(cached);
        const setSpy = jest.spyOn(cacheHelper, 'setCachedJson').mockResolvedValue(undefined);

        const { service, cuisineRepository } = createMocks();
        await expect(service.getCuisines()).resolves.toEqual(cached);
        expect(cuisineRepository.findCuisines).not.toHaveBeenCalled();

        getSpy.mockResolvedValueOnce(null);
        cuisineRepository.findCuisines.mockResolvedValueOnce([{ _id: 'c1', name: 'Indian' }]);
        await service.getCuisines();
        expect(setSpy).toHaveBeenCalledWith('cache:cuisines:all', [{ _id: 'c1', name: 'Indian' }], 1800);

        getSpy.mockRestore();
        setSpy.mockRestore();
    });
});
