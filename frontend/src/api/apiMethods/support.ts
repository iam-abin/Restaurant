import makeApiCall from '../apiCall';
import supportApiUrls from '../urls/support';
import {
    IResponse,
    SupportPriority,
    SupportRequestStatus,
    SupportRequestType,
    TicketCategory,
} from '../../types';

export const submitContactUsApi = async (payload: {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
}): Promise<IResponse> => {
    return await makeApiCall('post', supportApiUrls.contactUrl, payload);
};

export const raiseTicketApi = async (payload: {
    category: TicketCategory;
    priority: SupportPriority;
    orderReference?: string;
    subject: string;
    message: string;
}): Promise<IResponse> => {
    return await makeApiCall('post', supportApiUrls.ticketsUrl, payload);
};

export const getMyTicketsApi = async (params?: {
    page?: number;
    limit?: number;
    status?: SupportRequestStatus | '';
}): Promise<IResponse> => {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    return await makeApiCall('get', `${supportApiUrls.myTicketsUrl}${qs ? `?${qs}` : ''}`);
};

export const getAdminSupportRequestsApi = async (params?: {
    page?: number;
    limit?: number;
    type?: SupportRequestType | '';
    status?: SupportRequestStatus | '';
    search?: string;
}): Promise<IResponse> => {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.type) query.set('type', params.type);
    if (params?.status) query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    return await makeApiCall('get', `${supportApiUrls.adminSupportUrl}${qs ? `?${qs}` : ''}`);
};

export const updateAdminSupportStatusApi = async (
    id: string,
    payload: { status: SupportRequestStatus; adminNote?: string },
): Promise<IResponse> => {
    return await makeApiCall('patch', supportApiUrls.adminUpdateSupportUrl(id), payload);
};
