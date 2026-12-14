const PROFILE_URL = '/profile';

const profileApiUrls = {
    getProfileUrl: `${PROFILE_URL}`,
    getProfilesUrl: (page: number, limit?: number) =>
        `${PROFILE_URL}/users?page=${page ?? 1}${limit ? `&limit=${limit}` : ''}`,
    searchProfileUrl: (searchText: string, page: number, limit?: number) =>
        `${PROFILE_URL}/search?searchText=${searchText ?? ''}&page=${page ?? 1}${limit ? `&limit=${limit}` : ''}`,
    updateProfileUrl: `${PROFILE_URL}`,
    customersAdminUrl: (options?: {
        page?: number;
        limit?: number;
        search?: string;
        branchId?: string;
        status?: string;
    }) => {
        const params = new URLSearchParams();
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.search) params.set('search', options.search);
        if (options?.branchId) params.set('branchId', options.branchId);
        if (options?.status) params.set('status', options.status);
        const queryString = params.toString();
        return `${PROFILE_URL}/customers${queryString ? `?${queryString}` : ''}`;
    },
    customerOrdersAdminUrl: (
        userId: string,
        options?: { page?: number; limit?: number; branchId?: string },
    ) => {
        const params = new URLSearchParams();
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.branchId) params.set('branchId', options.branchId);
        const queryString = params.toString();
        return `${PROFILE_URL}/customers/${userId}/orders${queryString ? `?${queryString}` : ''}`;
    },
    customerAdminByIdUrl: (userId: string) => `${PROFILE_URL}/customers/${userId}`,
};

export default profileApiUrls;
