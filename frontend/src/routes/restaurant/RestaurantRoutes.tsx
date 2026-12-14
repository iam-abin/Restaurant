import { lazy } from 'react';
import { RoleProtectedRoute } from '../ProtectedRoute';
import { UserRole } from '../../types';

const BranchLayout = lazy(() => import('../../layout/BranchLayout'));
const RestaurantDashBoard = lazy(() => import('../../pages/restaurant/RestaurantDashBoard'));
const RestaurantProfile = lazy(() => import('../../pages/restaurant/RestaurantProfile'));
const BranchStaffList = lazy(() => import('../../pages/restaurant/BranchStaffList'));
const Menu = lazy(() => import('../../pages/restaurant/Menu'));
const Orders = lazy(() => import('../../pages/restaurant/Orders'));

const RestaurantRoutes = () => ({
    path: '/restaurant',
    element: (
        <RoleProtectedRoute
            allowedRoles={[UserRole.BRANCH_ADMIN, UserRole.BRANCH_EXECUTIVE, UserRole.RESTAURANT]}
        >
            <BranchLayout />
        </RoleProtectedRoute>
    ),
    children: [
        {
            path: '',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.BRANCH_ADMIN, UserRole.RESTAURANT]}>
                    <RestaurantDashBoard />
                </RoleProtectedRoute>
            ),
        },
        {
            path: 'details',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.BRANCH_ADMIN, UserRole.RESTAURANT]}>
                    <RestaurantProfile />
                </RoleProtectedRoute>
            ),
        },
        {
            path: 'staff',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.BRANCH_ADMIN, UserRole.RESTAURANT]}>
                    <BranchStaffList />
                </RoleProtectedRoute>
            ),
        },
        { path: 'menu', element: <Menu /> },
        { path: 'orders', element: <Orders /> },
    ],
});

export default RestaurantRoutes;
