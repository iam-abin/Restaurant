import { lazy } from 'react';
import { Navigate } from 'react-router';
import { AuthenticatedUser } from '../AuthenticatedUser';

const Auth = lazy(() => import('../../pages/common/Auth'));
const ForgotPasswordEmail = lazy(() => import('../../pages/common/ForgotPasswordEmail'));
const ResetPassword = lazy(() => import('../../pages/common/ResetPassword'));
const Otp = lazy(() => import('../../pages/common/Otp'));
const ResetPasswordSended = lazy(() => import('../../pages/common/ResetPasswordSended'));

const AuthRoutes = () => [
    // 1. Customers Login / Signup
    {
        path: '/auth',
        element: (
            <AuthenticatedUser>
                <Auth />
            </AuthenticatedUser>
        ),
    },
    // 2. Super Admin Login
    {
        path: '/auth/super-admin',
        element: (
            <AuthenticatedUser>
                <Auth />
            </AuthenticatedUser>
        ),
    },
    // 3. Branch Portal Login (Branch Admin & Branch Executive)
    {
        path: '/auth/branch',
        element: (
            <AuthenticatedUser>
                <Auth />
            </AuthenticatedUser>
        ),
    },
    // Legacy redirects
    {
        path: '/auth/restaurant',
        element: <Navigate to="/auth/branch" replace />,
    },
    {
        path: '/auth/admin',
        element: <Navigate to="/auth/super-admin" replace />,
    },
    {
        path: '/forgot-password/email',
        element: (
            <AuthenticatedUser>
                <ForgotPasswordEmail />
            </AuthenticatedUser>
        ),
    },
    { path: '/forgot-password/resetlink-sended', element: <ResetPasswordSended /> },
    { path: '/reset-password/:uniqueId', element: <ResetPassword /> },
    { path: '/signup/otp', element: <Otp /> },
];

export default AuthRoutes;
