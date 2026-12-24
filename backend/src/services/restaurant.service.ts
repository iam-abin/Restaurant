import { autoInjectable } from 'tsyringe';
import {
    IDayTiming,
    IRestaurantResult,
    IRestaurantsData,
    IRestaurantUpdate,
    IRestaurantWithCuisines,
    ISearchRestaurantData,
    SearchFilterData,
    SearchFilterResult,
    SearchRestaurant,
} from '../types';
import {
    AddressRepository,
    CartRepository,
    CompanyUserRepository,
    PlatformTimingRepository,
    RatingRepository,
    RestaurantCuisineRepository,
    RestaurantRepository,
} from '../database/repositories';
import { IAddressDocument, IRestaurantDocument } from '../database/models';
import { DEFAULT_WEEKLY_TIMING, RESTAURANT_CACHE_TTL_SECONDS } from '../constants';
import { resolveBranchTimingInfo } from '../helpers/branch-timing.helper';
import { executeTransaction, getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import {
    buildRestaurantDetailCacheKey,
    buildRestaurantListCacheKey,
    getCachedJson,
    invalidateAuthUserCache,
    invalidateRestaurantCache,
    setCachedJson,
} from '../helpers/cache.helper';
import { S3Helper } from '../helpers/s3.helper';
import { NotFoundError } from '../errors';

interface ICachedRestaurantSharedData {
    restaurant: IRestaurantDocument;
    restaurantCuisines: IRestaurantResult['restaurantCuisines'];
    restaurantRating: IRestaurantResult['restaurantRating'];
    restaurantRatingsCount: number;
    defaultWeeklyTiming: readonly IDayTiming[];
}

@autoInjectable()
export class RestaurantService {
    constructor(
        private readonly companyUserRepository: CompanyUserRepository,
        private readonly addressRepository: AddressRepository,
        private readonly restaurantRepository: RestaurantRepository,
        private readonly restaurantCuisineRepository: RestaurantCuisineRepository,
        private readonly ratingRepository: RatingRepository,
        private readonly cartRepository: CartRepository,
        private readonly platformTimingRepository?: PlatformTimingRepository,
        private readonly s3Helper: S3Helper = new S3Helper(),
    ) {}

    private loadRestaurantSharedData = async (restaurantId: string): Promise<ICachedRestaurantSharedData> => {
        const cacheKey = buildRestaurantDetailCacheKey(restaurantId);
        const cached = await getCachedJson<ICachedRestaurantSharedData>(cacheKey);
        if (cached) return cached;

        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantById(restaurantId);
        if (!restaurant) throw new NotFoundError('Restaurant not found');

        const [restaurantCuisines, restaurantRating, restaurantRatingsCount, defaultTimingDoc] =
            await Promise.all([
                this.restaurantCuisineRepository.findRestaurantCuisines(restaurantId),
                this.ratingRepository.findRestaurantRating(restaurantId),
                this.ratingRepository.countRestaurantRatings(restaurant._id.toString()),
                this.platformTimingRepository?.getDefaultTiming() ?? Promise.resolve(null),
            ]);

        const shared: ICachedRestaurantSharedData = {
            restaurant,
            restaurantCuisines,
            restaurantRating,
            restaurantRatingsCount,
            defaultWeeklyTiming: defaultTimingDoc?.weeklyTiming ?? DEFAULT_WEEKLY_TIMING,
        };
        await setCachedJson(cacheKey, shared, RESTAURANT_CACHE_TTL_SECONDS);
        return shared;
    };

    public getARestaurant = async (
        restaurantId: string,
        userId: string,
    ): Promise<IRestaurantResult | null> => {
        const [shared, myRating, cartItemsCount] = await Promise.all([
            this.loadRestaurantSharedData(restaurantId),
            this.ratingRepository.findUserRating(restaurantId, userId),
            this.cartRepository.countCartItems(restaurantId, userId),
        ]);

        const timing = resolveBranchTimingInfo(shared.restaurant, shared.defaultWeeklyTiming);

        return {
            restaurant: shared.restaurant,
            restaurantCuisines: shared.restaurantCuisines,
            restaurantRating: shared.restaurantRating,
            restaurantRatingsCount: shared.restaurantRatingsCount,
            myRating: myRating ? myRating.rating : 0,
            cartItemsCount,
            timing,
        };
    };

    public getMyRestaurant = async (userId: string): Promise<IRestaurantWithCuisines> => {
        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantForCompanyUser(userId);
        if (!restaurant) throw new NotFoundError('Restaurant not found');

        const [cuisines, restaurantRating, restaurantRatingsCount, defaultTimingDoc] = await Promise.all([
            this.restaurantCuisineRepository.findRestaurantCuisines(restaurant._id.toString()),
            this.ratingRepository.findRestaurantRating(restaurant._id.toString()),
            this.ratingRepository.countRestaurantRatings(restaurant._id.toString()),
            this.platformTimingRepository?.getDefaultTiming() ?? Promise.resolve(null),
        ]);
        const timing = resolveBranchTimingInfo(
            restaurant,
            defaultTimingDoc?.weeklyTiming ?? DEFAULT_WEEKLY_TIMING,
        );
        return { restaurant, cuisines, restaurantRating, restaurantRatingsCount, timing };
    };

    public getRestaurants = async (page: number, limit: number): Promise<IRestaurantsData> => {
        const cacheKey = buildRestaurantListCacheKey(page, limit);
        const cached = await getCachedJson<IRestaurantsData>(cacheKey);
        if (cached) return cached;

        const skip: number = getPaginationSkipValue(page, limit);

        const [restaurants, restaurantsCount]: [IRestaurantDocument[], number] = await Promise.all([
            this.restaurantRepository.findRestaurants(skip, limit),
            this.restaurantRepository.countRestaurants(),
        ]);

        const numberOfPages: number = getPaginationTotalNumberOfPages(restaurantsCount, limit);
        const result: IRestaurantsData = { restaurants, numberOfPages };
        await setCachedJson(cacheKey, result, RESTAURANT_CACHE_TTL_SECONDS);
        return result;
    };

    public updateRestaurant = async (
        ownerId: string,
        restaurantData: IRestaurantUpdate,
        file?: Express.Multer.File,
    ): Promise<IRestaurantDocument | null> => {
        const { name, phone, city, country, deliveryTime } = restaurantData;

        const existingBranch = await this.restaurantRepository.findRestaurantForCompanyUser(ownerId);
        if (!existingBranch) throw new NotFoundError('Restaurant not found');

        let imageUrl: string | undefined;
        if (restaurantData.clearImage) {
            imageUrl = '';
        } else if (file) {
            imageUrl = await this.s3Helper.uploadMulterFile(file, 'restaurants');
        } else {
            const candidate = restaurantData.imageUrl?.trim() || restaurantData.image?.trim();
            if (candidate) imageUrl = candidate;
        }

        const updatedBranch = await executeTransaction(async (session) => {
            await this.companyUserRepository.updateCompanyUser(ownerId, { name, phone }, session);

            const existingAddressId =
                existingBranch.addressId &&
                typeof existingBranch.addressId === 'object' &&
                '_id' in existingBranch.addressId
                    ? existingBranch.addressId._id?.toString()
                    : existingBranch.addressId
                      ? String(existingBranch.addressId)
                      : undefined;

            const addressData: IAddressDocument | null = existingAddressId
                ? await this.addressRepository.updateAddressById(
                      existingAddressId,
                      { city, country },
                      session,
                  )
                : await this.addressRepository.updateAddress(
                      ownerId,
                      { userId: ownerId, city, country },
                      session,
                  );

            return this.restaurantRepository.updateBranchById(
                existingBranch._id.toString(),
                {
                    name,
                    phone,
                    addressId: addressData?._id.toString() ?? existingAddressId,
                    deliveryTime,
                    ...(imageUrl !== undefined ? { imageUrl } : {}),
                },
                session,
            );
        });

        if (imageUrl !== undefined) {
            await this.s3Helper.deleteIfReplaced(existingBranch.imageUrl, imageUrl);
        }

        await Promise.all([
            invalidateAuthUserCache('company', ownerId),
            invalidateRestaurantCache(existingBranch._id.toString()),
        ]);
        return updatedBranch;
    };

    public searchRestaurantByName = async (
        searchText: string,
        page: number,
        limit: number,
    ): Promise<ISearchRestaurantData> => {
        const skip: number = getPaginationSkipValue(page, limit);

        const { restaurants, totalCount } = await this.restaurantRepository.searchRestaurantByName(
            searchText,
            skip,
            limit,
        );

        const numberOfPages: number = getPaginationTotalNumberOfPages(totalCount, limit);
        return { restaurants, numberOfPages };
    };

    public searchFilterRestaurant = async ({
        searchText,
        searchQuery,
        selectedCuisines,
        page,
        limit,
    }: SearchRestaurant): Promise<SearchFilterData> => {
        const skip: number = getPaginationSkipValue(page, limit);

        let cuisinesArray: string[] = selectedCuisines.split(',');
        if (cuisinesArray.length) {
            cuisinesArray = cuisinesArray.filter((cuisine: string) => cuisine); // It avoid falsy values
        }

        const restaurantSearchResult: SearchFilterResult = await this.restaurantRepository.searchRestaurants(
            searchText,
            searchQuery,
            cuisinesArray,
            skip,
            limit,
        );

        const numberOfPages: number = getPaginationTotalNumberOfPages(
            restaurantSearchResult.totalCount,
            limit,
        );
        return { restaurants: restaurantSearchResult.restaurants, numberOfPages };
    };
}
