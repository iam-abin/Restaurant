import { axiosInstance } from './axiosInstance';
import { hotToastMessage } from '../utils';
import { ApiErrorResponse, IResponse } from '../types/api';
import { AxiosError } from 'axios';

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

const makeApiCall = async <T>(
    method: HttpMethod,
    url: string,
    data?: Record<string, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
    isFileUpload: boolean = false,
    customHeaders?: Record<string, string>,
): Promise<IResponse<T>> => {
    try {
        const headers: Record<string, string> = {
            ...(isFileUpload ? { 'Content-Type': 'multipart/form-data' } : {}),
            ...(customHeaders ?? {}),
        };
        const config = Object.keys(headers).length > 0 ? { headers } : {};
        const response =
            method === 'get'
                ? await axiosInstance.get(url, { ...config, params: data })
                : method === 'delete'
                  ? await axiosInstance.delete(url, { ...config, data })
                  : await axiosInstance[method](url, data, config);
        return response.data;
    } catch (error: unknown) {
        if (error instanceof AxiosError && error.response?.data) {
            const apiError = error.response.data as ApiErrorResponse;
            if (apiError.errors && apiError.errors.length > 0) {
                throw apiError.errors[0];
            }
        } else if (method !== 'get') {
            hotToastMessage('Something went wrong', 'error');
        }
        throw error;
    }
};

export default makeApiCall;
