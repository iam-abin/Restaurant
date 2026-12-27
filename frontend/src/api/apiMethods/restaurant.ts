import makeApiCall from '../apiCall';
import restaurantApiUrls from '../urls/restaurant';
import {
    IBranchesPaginatedResponse,
    IBranchListItem,
    IBranchStaffItem,
    IBranchStaffPaginatedResponse,
    IBranchTimingInfo,
    ICreateBranchStaffPayload,
    IDayTiming,
    IResponse,
    IUpdateBranchStaffPayload,
} from '../../types';

export const getARestaurantApi = async (restaurantId: string): Promise<IResponse> => {
    return await makeApiCall('get', restaurantApiUrls.getARestaurantUrl(restaurantId));
};

export const getMyRestaurantApi = async (): Promise<IResponse> => {
    return await makeApiCall('get', restaurantApiUrls.getMyRestaurantUrl);
};

export const getRestaurantsApi = async (page: number, limit?: number): Promise<IResponse> => {
    return await makeApiCall('get', restaurantApiUrls.getRestaurantsUrl(page, limit));
};

export interface IRestaurantUpdatePayload {
    name: string;
    city: string;
    country: string;
    deliveryTime: number;
    phone: string;
    imageUrl?: string;
    clearImage?: boolean;
}

export const updateRestaurantApi = async (data: IRestaurantUpdatePayload): Promise<IResponse> => {
    return await makeApiCall('patch', restaurantApiUrls.updateRestaurantUrl, data);
};

export interface ISearchRestaurantApi {
    searchText: string;
    searchQuery?: string;
    selectedCuisines?: string[];
    page: number;
    limit?: number;
}

export const searchRestaurantApi = async (
    searchText: string,
    page: number,
    limit?: number,
): Promise<IResponse> => {
    return await makeApiCall('get', restaurantApiUrls.searchRestaurantUrl(searchText, page, limit));
};

export const searchFilterRestaurantApi = async ({
    searchText,
    searchQuery,
    selectedCuisines,
    page,
    limit,
}: ISearchRestaurantApi): Promise<IResponse> => {
    return await makeApiCall(
        'get',
        restaurantApiUrls.searchFilterRestaurantUrl({
            searchText,
            searchQuery,
            selectedCuisines,
            page,
            limit,
        }),
    );
};

export const getBranchesApi = async (options?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
}): Promise<IResponse<IBranchesPaginatedResponse>> => {
    return makeApiCall<IBranchesPaginatedResponse>('get', restaurantApiUrls.branchesUrl(options));
};

export interface IBranchSavePayload {
    name?: string;
    address?: string;
    city?: string;
    country?: string;
    deliveryTime?: number;
    phone?: string;
    imageUrl?: string;
    clearImage?: boolean;
}

export const createBranchApi = async (data: IBranchSavePayload): Promise<IResponse<IBranchListItem>> => {
    return makeApiCall<IBranchListItem>('post', restaurantApiUrls.branchesUrl(), data);
};

export const updateBranchApi = async (
    restaurantId: string,
    data: IBranchSavePayload,
): Promise<IResponse<IBranchListItem>> => {
    return makeApiCall<IBranchListItem>('patch', restaurantApiUrls.branchByIdUrl(restaurantId), data);
};

export const toggleBranchBlockApi = async (restaurantId: string): Promise<IResponse<IBranchListItem>> => {
    return makeApiCall<IBranchListItem>('patch', restaurantApiUrls.branchBlockUrl(restaurantId));
};

export const getBranchStaffApi = async (
    restaurantId: string,
    options?: { page?: number; limit?: number; search?: string; role?: string },
): Promise<IResponse<IBranchStaffPaginatedResponse>> => {
    return makeApiCall<IBranchStaffPaginatedResponse>(
        'get',
        restaurantApiUrls.branchStaffUrl(restaurantId, options),
    );
};

export const createBranchStaffApi = async (
    restaurantId: string,
    data: ICreateBranchStaffPayload,
): Promise<IResponse<IBranchStaffItem>> => {
    return makeApiCall<IBranchStaffItem>('post', restaurantApiUrls.branchStaffUrl(restaurantId), data);
};

export const updateBranchStaffApi = async (
    restaurantId: string,
    userId: string,
    data: IUpdateBranchStaffPayload,
): Promise<IResponse<IBranchStaffItem>> => {
    return makeApiCall<IBranchStaffItem>(
        'patch',
        restaurantApiUrls.branchStaffMemberUrl(restaurantId, userId),
        data,
    );
};

export const toggleBranchStaffBlockApi = async (
    restaurantId: string,
    userId: string,
): Promise<IResponse<IBranchStaffItem>> => {
    return makeApiCall<IBranchStaffItem>(
        'patch',
        restaurantApiUrls.branchStaffBlockUrl(restaurantId, userId),
    );
};

export const getDefaultBranchTimingApi = async (): Promise<IResponse<{ weeklyTiming: IDayTiming[] }>> => {
    return makeApiCall<{ weeklyTiming: IDayTiming[] }>('get', restaurantApiUrls.defaultTimingUrl);
};

export const updateDefaultBranchTimingApi = async (
    weeklyTiming: IDayTiming[],
): Promise<IResponse<{ weeklyTiming: IDayTiming[] }>> => {
    return makeApiCall<{ weeklyTiming: IDayTiming[] }>('put', restaurantApiUrls.defaultTimingUrl, {
        weeklyTiming,
    });
};

export const getBranchTimingApi = async (restaurantId: string): Promise<IResponse<IBranchTimingInfo>> => {
    return makeApiCall<IBranchTimingInfo>('get', restaurantApiUrls.branchTimingUrl(restaurantId));
};

export const updateBranchTimingApi = async (
    restaurantId: string,
    weeklyTiming: IDayTiming[],
): Promise<IResponse<IBranchTimingInfo>> => {
    return makeApiCall<IBranchTimingInfo>('put', restaurantApiUrls.branchTimingUrl(restaurantId), {
        weeklyTiming,
    });
};

export const resetBranchTimingApi = async (restaurantId: string): Promise<IResponse<IBranchTimingInfo>> => {
    return makeApiCall<IBranchTimingInfo>('post', restaurantApiUrls.branchTimingResetUrl(restaurantId));
};

export const markBranchHolidayApi = async (
    restaurantId: string,
    payload: { date: string; reason: string },
): Promise<IResponse<IBranchTimingInfo>> => {
    return makeApiCall<IBranchTimingInfo>('post', restaurantApiUrls.branchHolidaysUrl(restaurantId), payload);
};

export const removeBranchHolidayApi = async (
    restaurantId: string,
    date: string,
): Promise<IResponse<IBranchTimingInfo>> => {
    return makeApiCall<IBranchTimingInfo>(
        'delete',
        restaurantApiUrls.branchHolidayDateUrl(restaurantId, date),
    );
};
