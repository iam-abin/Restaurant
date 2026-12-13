export interface EventLogsQueryParams {
    page?: number;
    limit?: number;
    search?: string;
    userRole?: string;
    outcome?: string;
}

const eventLogApiUrls = {
    getEventLogsUrl: (params?: EventLogsQueryParams): string => {
        const searchParams = new URLSearchParams();
        if (params?.page) searchParams.set('page', String(params.page));
        if (params?.limit) searchParams.set('limit', String(params.limit));
        if (params?.search) searchParams.set('search', params.search);
        if (params?.userRole) searchParams.set('userRole', params.userRole);
        if (params?.outcome) searchParams.set('outcome', params.outcome);
        const qs = searchParams.toString();
        return `/event-logs${qs ? `?${qs}` : ''}`;
    },
};

export default eventLogApiUrls;
