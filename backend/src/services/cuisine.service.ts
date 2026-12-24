import { autoInjectable } from 'tsyringe';
import { CACHE_CUISINES_ALL_KEY, LOOKUP_CACHE_TTL_SECONDS } from '../constants';
import { CuisineRepository } from '../database/repositories';
import { ICuisineDocument } from '../database/models';
import { getCachedJson, setCachedJson } from '../helpers/cache.helper';

@autoInjectable()
export class CuisineService {
    constructor(private readonly cuisineRepository: CuisineRepository) {}

    public searchCuisines = async (searchText: string): Promise<ICuisineDocument[]> => {
        const limit: number = 5;
        if (!searchText) {
            return await this.cuisineRepository.findCuisines(limit);
        }
        return await this.cuisineRepository.searchCuisinesByName(searchText, limit);
    };

    public getCuisines = async (): Promise<ICuisineDocument[]> => {
        const cached = await getCachedJson<ICuisineDocument[]>(CACHE_CUISINES_ALL_KEY);
        if (cached) return cached;

        const cuisines = await this.cuisineRepository.findCuisines();
        await setCachedJson(CACHE_CUISINES_ALL_KEY, cuisines, LOOKUP_CACHE_TTL_SECONDS);
        return cuisines;
    };
}
