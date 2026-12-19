import makeApiCall from '../apiCall';
import { IResponse } from '../../types/api';
import orderApiUrls from '../urls/order';

import {
    ICreateCashOrderPayload,
    IPendingCashOrder,
    IRestaurantOrder,
    OrderType,
    PaymentMethodType,
} from '../../types';

export const checkoutOrderApi = async (
    orderData: {
        restaurantId: string;
        paymentMethod?: PaymentMethodType;
        orderType?: OrderType;
    },
    idempotencyKey?: string,
): Promise<IResponse> => {
    return await makeApiCall(
        'post',
        orderApiUrls.checkoutOrderUrl,
        orderData,
        false,
        idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    );
};

export const verifyPaymentSessionApi = async (sessionId: string): Promise<IResponse> => {
    return await makeApiCall('get', orderApiUrls.verifyPaymentSessionUrl(sessionId));
};

export const getMyOrdersApi = async (currentPage: number, limit?: number): Promise<IResponse> => {
    return await makeApiCall('get', orderApiUrls.getMyOrdersUrl(currentPage, limit));
};

export const getRestaurantOrdersApi = async (
    restaurantId: string,
    currentPage: number,
    limit?: number,
): Promise<IResponse> => {
    return await makeApiCall('get', orderApiUrls.getRestaurantOrdersUrl(restaurantId, currentPage, limit));
};

export const updateOrderStatusApi = async (orderId: string, status: string): Promise<IResponse> => {
    return await makeApiCall('patch', orderApiUrls.updateOrderStatusUrl(orderId), {
        status,
    });
};

export const getPendingCashOrdersApi = async (
    restaurantId: string,
    contact: string,
): Promise<IResponse<IPendingCashOrder[]>> => {
    return await makeApiCall<IPendingCashOrder[]>(
        'get',
        orderApiUrls.getPendingCashOrdersUrl(restaurantId, contact),
    );
};

export const collectCashPaymentApi = async (orderId: string, customerContact: string): Promise<IResponse> => {
    return await makeApiCall('patch', orderApiUrls.collectCashPaymentUrl(orderId), {
        customerContact,
    });
};

export const createCashOrderApi = async (
    restaurantId: string,
    payload: ICreateCashOrderPayload,
    idempotencyKey?: string,
): Promise<IResponse<IRestaurantOrder>> => {
    return await makeApiCall<IRestaurantOrder>(
        'post',
        orderApiUrls.createCashOrderUrl(restaurantId),
        payload,
        false,
        idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    );
};
