import makeApiCall from '../apiCall';
import blogApiUrls from '../urls/blog';
import {
    IAdminBlogsPaginatedResponse,
    IBlogPost,
    IPublicBlogsPaginatedResponse,
    IResponse,
} from '../../types';

export const getPublishedBlogsApi = async (options?: {
    page?: number;
    limit?: number;
    search?: string;
    template?: string;
}): Promise<IResponse<IPublicBlogsPaginatedResponse>> => {
    return makeApiCall<IPublicBlogsPaginatedResponse>('get', blogApiUrls.publicListUrl(options));
};

export const getPublishedBlogBySlugApi = async (slug: string): Promise<IResponse<IBlogPost>> => {
    return makeApiCall<IBlogPost>('get', blogApiUrls.publicBySlugUrl(slug));
};

export const getAdminBlogsApi = async (options?: {
    page?: number;
    limit?: number;
    search?: string;
    template?: string;
    status?: string;
}): Promise<IResponse<IAdminBlogsPaginatedResponse>> => {
    return makeApiCall<IAdminBlogsPaginatedResponse>('get', blogApiUrls.adminListUrl(options));
};

export const getAdminBlogByIdApi = async (blogId: string): Promise<IResponse<IBlogPost>> => {
    return makeApiCall<IBlogPost>('get', blogApiUrls.adminByIdUrl(blogId));
};

export const createBlogApi = async (data: FormData): Promise<IResponse<IBlogPost>> => {
    return makeApiCall<IBlogPost>('post', blogApiUrls.adminCreateUrl, data, true);
};

export const updateBlogApi = async (blogId: string, data: FormData): Promise<IResponse<IBlogPost>> => {
    return makeApiCall<IBlogPost>('patch', blogApiUrls.adminByIdUrl(blogId), data, true);
};

export const deleteBlogApi = async (blogId: string): Promise<IResponse<{ deleted: boolean }>> => {
    return makeApiCall<{ deleted: boolean }>('delete', blogApiUrls.adminByIdUrl(blogId));
};
