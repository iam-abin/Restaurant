import makeApiCall from '../apiCall';
import { IResponse } from '../../types/api';
import menuApiUrls from '../urls/menu';
import {
    IAdminProductBranchesResponse,
    IAdminProductsPaginatedResponse,
    ICategoriesPaginatedResponse,
    ICategorySummaryItem,
    ICategoryTreeItem,
    IMenu,
    IPublicCatalogShowcaseResponse,
} from '../../types';

export const getPublicCatalogShowcaseApi = async (options?: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    subCategoryId?: string;
    featuredOnly?: boolean;
}): Promise<IResponse<IPublicCatalogShowcaseResponse>> => {
    return makeApiCall<IPublicCatalogShowcaseResponse>('get', menuApiUrls.publicShowcaseUrl(options));
};

export const addMenuItemApi = async (data: Omit<IMenu, '_id'>): Promise<IResponse> => {
    return await makeApiCall('post', menuApiUrls.addMenuItemUrl, data);
};

export const getMenuItemApi = async (menuItemId: string): Promise<IResponse> => {
    return await makeApiCall('get', menuApiUrls.getMenuItemUrl(menuItemId));
};

export const getMenuApi = async (restaurantId: string, page: number, limit?: number): Promise<IResponse> => {
    return await makeApiCall('get', menuApiUrls.getMenuUrl(restaurantId, page, limit));
};

export const editMenuItemApi = async (menuId: string, data: Partial<IMenu>): Promise<IResponse> => {
    return await makeApiCall('patch', menuApiUrls.editMenuItemUrl(menuId), data);
};

export const closeOpenMenuItemApi = async (menuItemId: string): Promise<IResponse> => {
    return await makeApiCall('patch', menuApiUrls.closeOpenMenuItemUrl(menuItemId));
};

export const getAdminProductsApi = async (options?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    cuisine?: string;
    categoryId?: string;
    subCategoryId?: string;
}): Promise<IResponse<IAdminProductsPaginatedResponse>> => {
    return makeApiCall<IAdminProductsPaginatedResponse>('get', menuApiUrls.adminProductsUrl(options));
};

export const getAdminCategoryTreeApi = async (): Promise<IResponse<ICategoryTreeItem[]>> => {
    return makeApiCall<ICategoryTreeItem[]>('get', menuApiUrls.adminCategoriesUrl({ tree: true }));
};

export const getAdminCategoriesApi = async (options?: {
    page?: number;
    limit?: number;
    search?: string;
    type?: string;
    parentId?: string;
    status?: string;
}): Promise<IResponse<ICategoriesPaginatedResponse>> => {
    return makeApiCall<ICategoriesPaginatedResponse>('get', menuApiUrls.adminCategoriesUrl(options));
};

export const createAdminCategoryApi = async (data: {
    name: string;
    description?: string;
    parentId?: string | null;
}): Promise<IResponse<ICategorySummaryItem>> => {
    return makeApiCall<ICategorySummaryItem>('post', menuApiUrls.adminCategoriesUrl(), data);
};

export const updateAdminCategoryApi = async (
    categoryId: string,
    data: { name?: string; description?: string; parentId?: string | null },
): Promise<IResponse<ICategorySummaryItem>> => {
    return makeApiCall<ICategorySummaryItem>('patch', menuApiUrls.adminCategoryByIdUrl(categoryId), data);
};

export const toggleAdminCategoryStatusApi = async (
    categoryId: string,
): Promise<IResponse<ICategorySummaryItem>> => {
    return makeApiCall<ICategorySummaryItem>('patch', menuApiUrls.adminCategoryToggleUrl(categoryId));
};

export interface IAdminProductPayload {
    name?: string;
    description?: string;
    cuisine?: string;
    categoryId?: string;
    subCategoryId?: string;
    price?: number;
    salePrice?: number;
    featured?: boolean;
    imageUrl?: string;
    clearImage?: boolean;
}

export const createAdminProductApi = async (data: IAdminProductPayload): Promise<IResponse<IMenu>> => {
    return makeApiCall<IMenu>('post', menuApiUrls.adminProductsUrl(), data);
};

export const updateAdminProductApi = async (
    menuItemId: string,
    data: IAdminProductPayload,
): Promise<IResponse<IMenu>> => {
    return makeApiCall<IMenu>('patch', menuApiUrls.adminProductByIdUrl(menuItemId), data);
};

export const toggleAdminProductStatusApi = async (menuItemId: string): Promise<IResponse<IMenu>> => {
    return makeApiCall<IMenu>('patch', menuApiUrls.adminProductToggleUrl(menuItemId));
};

export const getAdminProductBranchesApi = async (
    menuItemId: string,
    options?: { page?: number; limit?: number; search?: string; status?: string },
): Promise<IResponse<IAdminProductBranchesResponse>> => {
    return makeApiCall<IAdminProductBranchesResponse>(
        'get',
        menuApiUrls.adminProductBranchesUrl(menuItemId, options),
    );
};

export const toggleAdminProductBranchOverrideApi = async (
    menuItemId: string,
    restaurantId: string,
): Promise<IResponse<{ branchId: string; menuItemId: string; isClosed: boolean }>> => {
    return makeApiCall<{ branchId: string; menuItemId: string; isClosed: boolean }>(
        'patch',
        menuApiUrls.adminProductBranchToggleUrl(menuItemId, restaurantId),
    );
};
