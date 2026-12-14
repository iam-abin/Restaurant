import makeApiCall from '../apiCall';
import eventLogApiUrls, { EventLogsQueryParams } from '../urls/event-log';
import { IEventLogsResponse, IResponse } from '../../types';

export const getEventLogsApi = async (
    params?: EventLogsQueryParams,
): Promise<IResponse<IEventLogsResponse>> => {
    return makeApiCall<IEventLogsResponse>('get', eventLogApiUrls.getEventLogsUrl(params));
};
