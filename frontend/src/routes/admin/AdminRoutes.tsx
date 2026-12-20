import { lazy } from 'react';
import { RoleProtectedRoute } from '../ProtectedRoute';
import { UserRole } from '../../types';

const AdminLayout = lazy(() => import('../../layout/AdminLayout'));
const AdminDashboard = lazy(() => import('../../pages/admin/AdminDashboard'));
const AdminReports = lazy(() => import('../../pages/admin/AdminReports'));
const Users = lazy(() => import('../../pages/admin/UsersList'));
const RestaurantsList = lazy(() => import('../../pages/admin/RestaurantsList'));
const ProductsList = lazy(() => import('../../pages/admin/ProductsList'));
const RolesPermissions = lazy(() => import('../../pages/admin/RolesPermissions'));
const EventLogs = lazy(() => import('../../pages/admin/EventLogs'));
const SupportCenter = lazy(() => import('../../pages/admin/SupportCenter'));
const BlogsManagement = lazy(() => import('../../pages/admin/BlogsManagement'));
const KnowledgeBase = lazy(() => import('../../pages/admin/KnowledgeBase'));
const PlatformSettings = lazy(() => import('../../pages/admin/PlatformSettings'));

const AdminRoutes = () => ({
    path: '/admin',
    element: (
        <RoleProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN, UserRole.ADMIN]}>
            <AdminLayout />
        </RoleProtectedRoute>
    ),
    children: [
        { path: '', element: <AdminDashboard /> },
        {
            path: 'reports',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
                    <AdminReports />
                </RoleProtectedRoute>
            ),
        },
        { path: 'users', element: <Users /> },
        { path: 'restaurants', element: <RestaurantsList /> },
        {
            path: 'products',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
                    <ProductsList />
                </RoleProtectedRoute>
            ),
        },
        {
            path: 'roles-permissions',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
                    <RolesPermissions />
                </RoleProtectedRoute>
            ),
        },
        {
            path: 'event-logs',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
                    <EventLogs />
                </RoleProtectedRoute>
            ),
        },
        {
            path: 'support',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
                    <SupportCenter />
                </RoleProtectedRoute>
            ),
        },
        {
            path: 'blogs',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
                    <BlogsManagement />
                </RoleProtectedRoute>
            ),
        },
        {
            path: 'knowledge-base',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
                    <KnowledgeBase />
                </RoleProtectedRoute>
            ),
        },
        {
            path: 'settings',
            element: (
                <RoleProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
                    <PlatformSettings />
                </RoleProtectedRoute>
            ),
        },
    ],
});

export default AdminRoutes;
