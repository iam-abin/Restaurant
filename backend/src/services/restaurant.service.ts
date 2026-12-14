import { autoInjectable } from 'tsyringe';
import {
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
    RatingRepository,
    RestaurantCuisineRepository,
    RestaurantRepository,
} from '../database/repositories';
import {
    IAddressDocument,
    IRatingDocument,
    IRestaurantCuisineDocument,
    IRestaurantDocument,
} from '../database/models';
import {
    executeTransaction,
    getPaginationSkipValue,
    getPaginationTotalNumberOfPages,
    uploadImageOnCloudinary,
} from '../utils';
import { NotFoundError } from '../errors';

@autoInjectable()
export class RestaurantService {
    constructor(
        private readonly companyUserRepository: CompanyUserRepository,
        private readonly addressRepository: AddressRepository,
        private readonly restaurantRepository: RestaurantRepository,
        private readonly restaurantCuisineRepository: RestaurantCuisineRepository,
        private readonly ratingRepository: RatingRepository,
        private readonly cartRepository: CartRepository,
    ) {}

    public getARestaurant = async (
        restaurantId: string,
        userId: string,
    ): Promise<IRestaurantResult | null> => {
        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantById(restaurantId);
        if (!restaurant) throw new NotFoundError('Restaurant not found');

        const [restaurantCuisines, restaurantRating, restaurantRatingsCount, myRating, cartItemsCount]: [
            IRestaurantCuisineDocument[],
            number,
            number,
            IRatingDocument | null,
            number,
        ] = await Promise.all([
            this.restaurantCuisineRepository.findRestaurantCuisines(restaurantId),
            this.ratingRepository.findRestaurantRating(restaurantId),
            this.ratingRepository.countRestaurantRatings(restaurant._id.toString()),
            this.ratingRepository.findUserRating(restaurant._id.toString(), userId),
            this.cartRepository.countCartItems(restaurantId, userId),
        ]);

        return {
            restaurant,
            restaurantCuisines,
            restaurantRating,
            restaurantRatingsCount,
            myRating: myRating ? myRating.rating : 0,
            cartItemsCount,
        };
    };

    public getMyRestaurant = async (userId: string): Promise<IRestaurantWithCuisines> => {
        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantForCompanyUser(userId);
        if (!restaurant) throw new NotFoundError('Restaurant not found');

        const [cuisines, restaurantRating, restaurantRatingsCount]: [
            IRestaurantCuisineDocument[],
            number,
            number,
        ] = await Promise.all([
            this.restaurantCuisineRepository.findRestaurantCuisines(restaurant._id.toString()),
            this.ratingRepository.findRestaurantRating(restaurant._id.toString()),
            this.ratingRepository.countRestaurantRatings(restaurant._id.toString()),
        ]);
        return { restaurant, cuisines, restaurantRating, restaurantRatingsCount };
    };

    public getRestaurants = async (page: number, limit: number): Promise<IRestaurantsData> => {
        const skip: number = getPaginationSkipValue(page, limit);

        const [restaurants, restaurantsCount]: [IRestaurantDocument[], number] = await Promise.all([
            this.restaurantRepository.findRestaurants(skip, limit),
            this.restaurantRepository.countRestaurants(),
        ]);

        const numberOfPages: number = getPaginationTotalNumberOfPages(restaurantsCount, limit);

        return { restaurants, numberOfPages };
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
        if (file) {
            imageUrl = await uploadImageOnCloudinary(file);
        }

        return executeTransaction(async (session) => {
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
                    ...(imageUrl ? { imageUrl } : {}),
                },
                session,
            );
        });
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
