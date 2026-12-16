import { lazy } from 'react';
import { RoleProtectedRoute } from '../ProtectedRoute';
import { UserRole } from '../../types';

const MainLayout = lazy(() => import('../../layout/MainLayout'));
const Landing = lazy(() => import('../../pages/user/Landing'));
const Profile = lazy(() => import('../../pages/user/UserProfile'));
const SearchResult = lazy(() => import('../../pages/user/SearchResult'));
const RestaurantDetails = lazy(() => import('../../pages/user/RestaurantDetails'));
const Cart = lazy(() => import('../../pages/user/Cart'));
const OrdersUser = lazy(() => import('../../pages/user/OrdersUser'));
const PaymentSuccess = lazy(() => import('../../pages/user/PaymentSuccess'));
const ContactUs = lazy(() => import('../../pages/user/ContactUs'));
const RaiseTicket = lazy(() => import('../../pages/user/RaiseTicket'));
const BlogsList = lazy(() => import('../../pages/user/BlogsList'));
const BlogDetail = lazy(() => import('../../pages/user/BlogDetail'));

const UserRoutes = () => ({
    path: '/',
    element: <MainLayout />,
    children: [
        { path: '/', element: <Landing /> },
        { path: '/blogs', element: <BlogsList /> },
        { path: '/blogs/:slug', element: <BlogDetail /> },
        { path: '/contact-us', element: <ContactUs /> },
        {
            path: '/raise-ticket',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.USER]}>
                    <RaiseTicket />
                </RoleProtectedRoute>
            ),
        },
        {
            path: '/profile',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.USER]}>
                    <Profile />
                </RoleProtectedRoute>
            ),
        },
        {
            path: '/search/:searchText',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.USER]}>
                    <SearchResult />
                </RoleProtectedRoute>
            ),
        },
        {
            path: '/user/restaurant/:restaurantId',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.USER]}>
                    <RestaurantDetails />
                </RoleProtectedRoute>
            ),
        },
        {
            path: '/cart/:restaurantId',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.USER]}>
                    <Cart />
                </RoleProtectedRoute>
            ),
        },
        {
            path: '/orders',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.USER]}>
                    <OrdersUser />
                </RoleProtectedRoute>
            ),
        },
        {
            path: '/order/success',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.USER]}>
                    <PaymentSuccess />
                </RoleProtectedRoute>
            ),
        },
    ],
});

export default UserRoutes;
