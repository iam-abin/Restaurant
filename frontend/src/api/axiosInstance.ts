import axios, { AxiosError } from 'axios';
import { BASE_URL_BACKEND } from '../constants';
import { hotToastMessage } from '../utils';

export const axiosInstance = axios.create({
    baseURL: BASE_URL_BACKEND,
    withCredentials: true,
});

import { store } from '../redux/store'; // Import your Redux store
import { resetAuth } from '../redux/slice/authSlice'; // Import an action to reset auth state
import { clearProfile, clearUserProfileList } from '../redux/slice/profileSlice';
import { clearMenus } from '../redux/slice/menusSlice';
import { clearCart } from '../redux/slice/cartSlice';
import { clearRestaurant, clearRestaurantList } from '../redux/slice/restaurantSlice';
import { clearAdminDashboard } from '../redux/slice/dashboardSlice';
import { ApiErrorResponse } from '../types';
import { clearOtpTokenTimer } from '../redux/slice/otpTokenSlice';
import { clearRestaurantOrdersList } from '../redux/slice/orderSlice';

declare module 'axios' {
    export interface AxiosRequestConfig {
        _retry?: boolean; // Add the _retry property as optional
    }
}

const clearAllState = (): void => {
    store.dispatch(resetAuth()); // Reset auth state in Redux
    // User
    store.dispatch(clearProfile());
    store.dispatch(clearMenus());
    store.dispatch(clearCart());

    // Restaurant
    store.dispatch(clearRestaurant());
    store.dispatch(clearMenus());
    store.dispatch(clearRestaurantOrdersList());
    // Admin
    store.dispatch(clearAdminDashboard());
    store.dispatch(clearUserProfileList());
    store.dispatch(clearRestaurantList());
    // common
    store.dispatch(clearOtpTokenTimer());
};

let refreshPromise: Promise<void> | null = null;

axiosInstance.interceptors.response.use(
    (response) => {
        return response;
    },
    async (error: AxiosError) => {
        const originalRequest = error.config;
        const isRefreshCall = originalRequest?.url?.includes('/auth/refresh');

        // If the response status is 401, attempt single-flight token refresh (skip for /auth/refresh itself)
        if (originalRequest && error.response?.status === 401 && !originalRequest._retry && !isRefreshCall) {
            // To prevent infinite loop
            originalRequest._retry = true;

            try {
                if (!refreshPromise) {
                    refreshPromise = axiosInstance
                        .post('/auth/refresh', null, { withCredentials: true })
                        .then(() => undefined)
                        .finally(() => {
                            refreshPromise = null;
                        });
                }
                await refreshPromise;
                // Retry the original request with rotated cookies
                return axiosInstance(originalRequest);
            } catch (refreshError: unknown) {
                if (refreshError instanceof AxiosError && refreshError.response?.data) {
                    const apiError = refreshError.response.data as ApiErrorResponse;
                    if (apiError.errors && apiError.errors.length > 0) {
                        hotToastMessage(apiError.errors[0].message, 'error');
                    }
                } else {
                    hotToastMessage('Token refresh failed due to an unknown error', 'error');
                }

                clearAllState();
                return Promise.reject(refreshError);
            }
        } else if (error.response?.status === 403) {
            const apiError = error.response.data as ApiErrorResponse | undefined;
            const firstMessage = apiError?.errors?.[0]?.message?.toLowerCase() ?? '';
            const isAccountRestriction =
                firstMessage.includes('blocked') || firstMessage.includes('not verified');

            // Only force logout when the account itself is blocked or unverified,
            // not when an authenticated user lacks RBAC permission for a single endpoint.
            if (isAccountRestriction) {
                clearAllState();
            }
        }
        return Promise.reject(error);
    },
);
