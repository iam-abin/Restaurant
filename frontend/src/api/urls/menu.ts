const MENU_URL = '/menu';

const menuApiUrls = {
    publicShowcaseUrl: (options?: {
        page?: number;
        limit?: number;
        search?: string;
        categoryId?: string;
        subCategoryId?: string;
        featuredOnly?: boolean;
    }) => {
        const params = new URLSearchParams();
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.search) params.set('search', options.search);
        if (options?.categoryId) params.set('categoryId', options.categoryId);
        if (options?.subCategoryId) params.set('subCategoryId', options.subCategoryId);
        if (options?.featuredOnly) params.set('featuredOnly', 'true');
        const queryString = params.toString();
        return `${MENU_URL}/catalog/showcase${queryString ? `?${queryString}` : ''}`;
    },
    addMenuItemUrl: `${MENU_URL}`,
    getMenuItemUrl: (menuItemId: string) => `${MENU_URL}/${menuItemId}`,
    getMenuUrl: (restaurantId: string, page: number, limit?: number) =>
        `${MENU_URL}/restaurant/${restaurantId}?page=${page ?? 1}${limit ? `&limit=${limit}` : ''}`,
    editMenuItemUrl: (menuItemId: string) => `${MENU_URL}/${menuItemId}`,
    closeOpenMenuItemUrl: (menuItemId: string) => `${MENU_URL}/close-open/${menuItemId}`,
    adminProductsUrl: (options?: {
        page?: number;
        limit?: number;
        search?: string;
        status?: string;
        cuisine?: string;
        categoryId?: string;
        subCategoryId?: string;
    }) => {
        const params = new URLSearchParams();
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.search) params.set('search', options.search);
        if (options?.status) params.set('status', options.status);
        if (options?.cuisine) params.set('cuisine', options.cuisine);
        if (options?.categoryId) params.set('categoryId', options.categoryId);
        if (options?.subCategoryId) params.set('subCategoryId', options.subCategoryId);
        const queryString = params.toString();
        return `${MENU_URL}/admin/products${queryString ? `?${queryString}` : ''}`;
    },
    adminCategoriesUrl: (options?: {
        tree?: boolean;
        page?: number;
        limit?: number;
        search?: string;
        type?: string;
        parentId?: string;
        status?: string;
    }) => {
        const params = new URLSearchParams();
        if (options?.tree) params.set('tree', 'true');
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.search) params.set('search', options.search);
        if (options?.type) params.set('type', options.type);
        if (options?.parentId) params.set('parentId', options.parentId);
        if (options?.status) params.set('status', options.status);
        const queryString = params.toString();
        return `${MENU_URL}/admin/categories${queryString ? `?${queryString}` : ''}`;
    },
    adminCategoryByIdUrl: (categoryId: string) => `${MENU_URL}/admin/categories/${categoryId}`,
    adminCategoryToggleUrl: (categoryId: string) => `${MENU_URL}/admin/categories/${categoryId}/toggle`,
    adminProductByIdUrl: (menuItemId: string) => `${MENU_URL}/admin/products/${menuItemId}`,
    adminProductToggleUrl: (menuItemId: string) => `${MENU_URL}/admin/products/${menuItemId}/toggle`,
    adminProductBranchesUrl: (
        menuItemId: string,
        options?: { page?: number; limit?: number; search?: string; status?: string },
    ) => {
        const params = new URLSearchParams();
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.search) params.set('search', options.search);
        if (options?.status) params.set('status', options.status);
        const queryString = params.toString();
        return `${MENU_URL}/admin/products/${menuItemId}/branches${queryString ? `?${queryString}` : ''}`;
    },
    adminProductBranchToggleUrl: (menuItemId: string, restaurantId: string) =>
        `${MENU_URL}/admin/products/${menuItemId}/branches/${restaurantId}/toggle`,
};

export default menuApiUrls;
