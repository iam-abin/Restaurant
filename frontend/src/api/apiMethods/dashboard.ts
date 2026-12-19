import makeApiCall from '../apiCall';
import { IResponse } from '../../types/api';
import { IAdminReportQuery, IAdminReportResponse } from '../../types/dashboard';
import dashboardApiUrls from '../urls/dashboard';

export const getRestaurantDashboardApi = async (query?: IAdminReportQuery): Promise<IResponse> => {
    return await makeApiCall('get', dashboardApiUrls.getRestaurantDashboardUrl(query));
};

export const getAdminDashboardCardApi = async (query?: IAdminReportQuery): Promise<IResponse> => {
    return await makeApiCall('get', dashboardApiUrls.getAdminDashboardCardUrl(query));
};

export const getAdminDashboardGraphApi = async (query: IAdminReportQuery | number): Promise<IResponse> => {
    const resolvedQuery: IAdminReportQuery =
        typeof query === 'number' ? { period: 'year', year: query } : query;
    return await makeApiCall('get', dashboardApiUrls.getAdminDashboardGraphUrl(resolvedQuery));
};

export const getAdminReportApi = async (
    query: IAdminReportQuery,
): Promise<IResponse<IAdminReportResponse>> => {
    return await makeApiCall<IAdminReportResponse>('get', dashboardApiUrls.getAdminReportUrl(query));
};
