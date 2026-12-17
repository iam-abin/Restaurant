import { IAdminReportQuery } from '../../types/dashboard';

const DASHBOARD_URL = '/dashboard';

const dashboardApiUrls = {
    getAdminDashboardCardUrl: `${DASHBOARD_URL}/admin/card`,
    getAdminDashboardGraphUrl: (year: number) => `${DASHBOARD_URL}/admin/graph?year=${year}`,
    getAdminReportUrl: (query: IAdminReportQuery) => {
        const params = new URLSearchParams();
        params.set('period', query.period);
        if (query.year !== undefined) params.set('year', String(query.year));
        if (query.startDate) params.set('startDate', query.startDate);
        if (query.endDate) params.set('endDate', query.endDate);
        if (query.tzOffsetMinutes !== undefined) {
            params.set('tzOffsetMinutes', String(query.tzOffsetMinutes));
        }
        return `${DASHBOARD_URL}/admin/report?${params.toString()}`;
    },
    getRestaurantDashboardUrl: `${DASHBOARD_URL}/restaurant`,
};

export default dashboardApiUrls;
