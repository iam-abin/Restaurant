import { IAdminReportQuery } from '../../types/dashboard';

const DASHBOARD_URL = '/dashboard';

const buildPeriodQueryString = (query?: IAdminReportQuery): string => {
    const resolved: IAdminReportQuery = query ?? {
        period: 'today',
        tzOffsetMinutes: new Date().getTimezoneOffset(),
    };
    const params = new URLSearchParams();
    params.set('period', resolved.period);
    if (resolved.year !== undefined) params.set('year', String(resolved.year));
    if (resolved.startDate) params.set('startDate', resolved.startDate);
    if (resolved.endDate) params.set('endDate', resolved.endDate);
    params.set('tzOffsetMinutes', String(resolved.tzOffsetMinutes ?? new Date().getTimezoneOffset()));
    return params.toString();
};

const dashboardApiUrls = {
    getAdminDashboardCardUrl: (query?: IAdminReportQuery) =>
        `${DASHBOARD_URL}/admin/card?${buildPeriodQueryString(query)}`,
    getAdminDashboardGraphUrl: (query?: IAdminReportQuery) =>
        `${DASHBOARD_URL}/admin/graph?${buildPeriodQueryString(query)}`,
    getAdminReportUrl: (query: IAdminReportQuery) =>
        `${DASHBOARD_URL}/admin/report?${buildPeriodQueryString(query)}`,
    getRestaurantDashboardUrl: (query?: IAdminReportQuery) =>
        `${DASHBOARD_URL}/restaurant?${buildPeriodQueryString(query)}`,
};

export default dashboardApiUrls;
