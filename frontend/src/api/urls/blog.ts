const BLOG_URL = '/blogs';

const blogApiUrls = {
    publicListUrl: (options?: { page?: number; limit?: number; search?: string; template?: string }) => {
        const params = new URLSearchParams();
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.search) params.set('search', options.search);
        if (options?.template) params.set('template', options.template);
        const qs = params.toString();
        return `${BLOG_URL}${qs ? `?${qs}` : ''}`;
    },
    publicBySlugUrl: (slug: string) => `${BLOG_URL}/post/${encodeURIComponent(slug)}`,
    adminListUrl: (options?: {
        page?: number;
        limit?: number;
        search?: string;
        template?: string;
        status?: string;
    }) => {
        const params = new URLSearchParams();
        if (options?.page) params.set('page', String(options.page));
        if (options?.limit) params.set('limit', String(options.limit));
        if (options?.search) params.set('search', options.search);
        if (options?.template) params.set('template', options.template);
        if (options?.status) params.set('status', options.status);
        const qs = params.toString();
        return `${BLOG_URL}/admin${qs ? `?${qs}` : ''}`;
    },
    adminCreateUrl: `${BLOG_URL}/admin`,
    adminByIdUrl: (blogId: string) => `${BLOG_URL}/admin/${blogId}`,
};

export default blogApiUrls;
