import makeApiCall from '../apiCall';
import profileApiUrls from '../urls/profile';
import {
    ICustomerAdminItem,
    ICustomerAdminOrdersResponse,
    ICustomersAdminPaginatedResponse,
    IResponse,
    IUpdateCustomerAdminPayload,
    ProfileUpdate,
} from '../../types';

export const getProfileApi = async (): Promise<IResponse> => {
    return await makeApiCall('get', profileApiUrls.getProfileUrl);
};

export const getProfilesApi = async (page: number, limit?: number): Promise<IResponse> => {
    return await makeApiCall('get', profileApiUrls.getProfilesUrl(page, limit));
};

export const searchProfileApi = async (
    searchKey: string,
    page: number,
    limit?: number,
): Promise<IResponse> => {
    return await makeApiCall('get', profileApiUrls.searchProfileUrl(searchKey, page, limit));
};

export const updateProfileApi = async (updateData: ProfileUpdate): Promise<IResponse> => {
    return await makeApiCall('patch', profileApiUrls.updateProfileUrl, updateData);
};

export const getCustomersAdminApi = async (options?: {
    page?: number;
    limit?: number;
    search?: string;
    branchId?: string;
    status?: string;
}): Promise<IResponse<ICustomersAdminPaginatedResponse>> => {
    return makeApiCall<ICustomersAdminPaginatedResponse>('get', profileApiUrls.customersAdminUrl(options));
};

export const getCustomerOrdersAdminApi = async (
    userId: string,
    options?: { page?: number; limit?: number; branchId?: string },
): Promise<IResponse<ICustomerAdminOrdersResponse>> => {
    return makeApiCall<ICustomerAdminOrdersResponse>(
        'get',
        profileApiUrls.customerOrdersAdminUrl(userId, options),
    );
};

export const updateCustomerAdminApi = async (
    userId: string,
    data: IUpdateCustomerAdminPayload,
): Promise<IResponse<ICustomerAdminItem>> => {
    return makeApiCall<ICustomerAdminItem>('patch', profileApiUrls.customerAdminByIdUrl(userId), data);
};
