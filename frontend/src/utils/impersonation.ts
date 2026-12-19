import type { AppDispatch } from '../redux/store';
import { clearAdminDashboard } from '../redux/slice/dashboardSlice';
import { clearMenus } from '../redux/slice/menusSlice';
import { clearRestaurantOrdersList } from '../redux/slice/orderSlice';
import { clearOtpTokenTimer } from '../redux/slice/otpTokenSlice';
import { clearUserProfileList } from '../redux/slice/profileSlice';
import { clearRestaurant, clearRestaurantList } from '../redux/slice/restaurantSlice';
import { UserRole } from '../types';

export const clearPortalReduxState = (dispatch: AppDispatch): void => {
    dispatch(clearAdminDashboard());
    dispatch(clearUserProfileList());
    dispatch(clearRestaurantList());
    dispatch(clearRestaurant());
    dispatch(clearMenus());
    dispatch(clearRestaurantOrdersList());
    dispatch(clearOtpTokenTimer());
};

export const resolvePortalRouteForRole = (role?: UserRole): string => {
    if (role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN) return '/admin';
    if (role === UserRole.BRANCH_EXECUTIVE) return '/restaurant/orders';
    if (role === UserRole.BRANCH_ADMIN || role === UserRole.RESTAURANT) return '/restaurant';
    return '/';
};
