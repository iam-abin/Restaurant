import { Navigate, useLocation } from 'react-router';
import { useAppSelector } from '../redux/hooks';
import { RootState } from '../redux/store';
import { ReactNode } from 'react';
import { IUser, UserRole } from '../types';
import { checkRole } from '../utils';

interface RoleProtectedRouteProps {
    children: ReactNode;
    allowedRoles?: string[];
}

export const RoleProtectedRoute: React.FC<RoleProtectedRouteProps> = ({ children, allowedRoles }) => {
    const authData: IUser | null = useAppSelector((state: RootState) => state.authReducer.authData);
    const location = useLocation();

    if (!authData) {
        const loginRedirect = location.pathname.startsWith('/admin')
            ? '/auth/super-admin'
            : location.pathname.startsWith('/restaurant')
              ? '/auth/branch'
              : '/auth';
        return <Navigate to={loginRedirect} replace />;
    }

    const CURRENT_USER_ROLE: UserRole = authData?.role;
    if (authData && allowedRoles?.length && !allowedRoles.includes(CURRENT_USER_ROLE)) {
        const redirectPath =
            checkRole(UserRole.SUPER_ADMIN, CURRENT_USER_ROLE) || checkRole(UserRole.ADMIN, CURRENT_USER_ROLE)
                ? '/admin'
                : checkRole(UserRole.BRANCH_EXECUTIVE, CURRENT_USER_ROLE)
                  ? '/restaurant/orders'
                  : checkRole(UserRole.RESTAURANT, CURRENT_USER_ROLE) ||
                      checkRole(UserRole.BRANCH_ADMIN, CURRENT_USER_ROLE)
                    ? '/restaurant'
                    : '/';
        return <Navigate to={redirectPath} replace />;
    }

    return <>{children}</>;
};
