import { ISearchRestaurantApi } from '../apiMethods/restaurant';

const RESTAURANT_URL = '/restaurant';

const restaurantApiUrls = {
    getARestaurantUrl: (restaurantId: string) => `${RESTAURANT_URL}/${restaurantId}`,
    getMyRestaurantUrl: `${RESTAURANT_URL}`,
    getRestaurantsUrl: (page: number, limit?: number) =>
        `${RESTAURANT_URL}/restaurants?page=${page ?? 1}${limit ? `&limit=${limit}` : ''}`,
    updateRestaurantUrl: `${RESTAURANT_URL}`,
    searchRestaurantUrl: (searchText: string, page: number, limit?: number) =>
        `${RESTAURANT_URL}/search?searchText=${searchText ?? ''}&page=${page ?? 1}${limit ? `&limit=${limit}` : ''}`,
    searchFilterRestaurantUrl: ({
        searchText,
        searchQuery,
        selectedCuisines,
        page,
        limit,
    }: ISearchRestaurantApi): string =>
        `${RESTAURANT_URL}/search-filter?searchText=${searchText ?? ''}&searchQuery=${searchQuery ?? ''}&selectedCuisines=${selectedCuisines}&page=${page ?? 1}${limit ? `&limit=${limit}` : ''}`,
    branchesUrl: (options?: { page?: number; limit?: number; search?: string; status?: string }) => {
        const params = new URLSearchParams();
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.search) params.set('search', options.search);
        if (options?.status) params.set('status', options.status);
        const queryString = params.toString();
        return `${RESTAURANT_URL}/branches${queryString ? `?${queryString}` : ''}`;
    },
    branchByIdUrl: (restaurantId: string) => `${RESTAURANT_URL}/branches/${restaurantId}`,
    branchBlockUrl: (restaurantId: string) => `${RESTAURANT_URL}/branches/${restaurantId}/block`,
    branchStaffUrl: (
        restaurantId: string,
        options?: { page?: number; limit?: number; search?: string; role?: string },
    ) => {
        const params = new URLSearchParams();
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.search) params.set('search', options.search);
        if (options?.role) params.set('role', options.role);
        const queryString = params.toString();
        return `${RESTAURANT_URL}/branches/${restaurantId}/staff${queryString ? `?${queryString}` : ''}`;
    },
    branchStaffMemberUrl: (restaurantId: string, userId: string) =>
        `${RESTAURANT_URL}/branches/${restaurantId}/staff/${userId}`,
    branchStaffBlockUrl: (restaurantId: string, userId: string) =>
        `${RESTAURANT_URL}/branches/${restaurantId}/staff/${userId}/block`,
    defaultTimingUrl: `${RESTAURANT_URL}/timings/default`,
    branchTimingUrl: (restaurantId: string) => `${RESTAURANT_URL}/branches/${restaurantId}/timing`,
    branchTimingResetUrl: (restaurantId: string) => `${RESTAURANT_URL}/branches/${restaurantId}/timing/reset`,
    branchHolidaysUrl: (restaurantId: string) => `${RESTAURANT_URL}/branches/${restaurantId}/holidays`,
    branchHolidayDateUrl: (restaurantId: string, date: string) =>
        `${RESTAURANT_URL}/branches/${restaurantId}/holidays/${encodeURIComponent(date)}`,
};

export default restaurantApiUrls;
