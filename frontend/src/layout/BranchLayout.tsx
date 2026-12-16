import React, { useEffect, useMemo, useState } from 'react';
import { NavigateFunction, useLocation, useNavigate } from 'react-router';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import LocalMallOutlinedIcon from '@mui/icons-material/LocalMallOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';

import { useAppDispatch, useAppSelector } from '../redux/hooks';
import { RootState } from '../redux/store';
import { IUser, UserRole } from '../types';
import { checkRole } from '../utils';
import { useConfirmationContext } from '../context/confirmationContext';
import { logoutUser } from '../redux/thunk/authThunk';
import { fetchMyRestaurant } from '../redux/thunk/restaurantThunk';
import { clearMenus } from '../redux/slice/menusSlice';
import { clearRestaurantOrdersList } from '../redux/slice/orderSlice';
import { clearRestaurant } from '../redux/slice/restaurantSlice';
import { clearOtpTokenTimer } from '../redux/slice/otpTokenSlice';
import ActiveSessionsModal from '../components/modal/ActiveSessionsModal';
import CollapsiblePortalLayout, { IPortalNavItem } from '../components/layout/CollapsiblePortalLayout';

interface IBranchNavItem extends IPortalNavItem {
    adminOnly?: boolean;
}

const BRANCH_PAGE_META: Record<string, { title: string; subtitle: string }> = {
    '/restaurant': {
        title: 'Branch Dashboard',
        subtitle: 'Live branch revenue, order status mix, and menu overview',
    },
    '/restaurant/orders': {
        title: 'Orders Queue',
        subtitle: 'Track incoming customer orders and update preparation status',
    },
    '/restaurant/menu': {
        title: 'Branch Menu',
        subtitle: 'Manage menu items and toggle live item availability',
    },
    '/restaurant/staff': {
        title: 'Branch Executives',
        subtitle: 'Add and manage executive staff assigned to your branch',
    },
    '/restaurant/details': {
        title: 'Branch Settings',
        subtitle: 'Update branch profile details, location, and delivery time',
    },
};

const BranchLayout: React.FC = () => {
    const currentUser: IUser | null = useAppSelector((store: RootState) => store.authReducer.authData);
    const { restaurantData } = useAppSelector((store: RootState) => store.restaurantReducer);
    const location = useLocation();
    const navigate: NavigateFunction = useNavigate();
    const dispatch = useAppDispatch();
    const { showConfirmation } = useConfirmationContext();
    const [sessionsOpen, setSessionsOpen] = useState<boolean>(false);

    const isBranchManager =
        checkRole(UserRole.BRANCH_ADMIN, currentUser?.role) ||
        checkRole(UserRole.RESTAURANT, currentUser?.role);

    useEffect(() => {
        if (!restaurantData && currentUser) {
            dispatch(fetchMyRestaurant());
        }
    }, [dispatch, restaurantData, currentUser]);

    const sectionTitle = isBranchManager ? 'Branch Management' : 'Operations Queue';

    const navItems: IBranchNavItem[] = useMemo(
        () => [
            {
                label: 'Dashboard',
                to: '/restaurant',
                icon: <DashboardOutlinedIcon fontSize="small" />,
                section: sectionTitle,
                adminOnly: true,
            },
            {
                label: isBranchManager ? 'Orders' : 'Orders Queue',
                to: '/restaurant/orders',
                icon: <LocalMallOutlinedIcon fontSize="small" />,
                section: sectionTitle,
            },
            {
                label: isBranchManager ? 'Menu Management' : 'Menu Availability',
                to: '/restaurant/menu',
                icon: <MenuBookOutlinedIcon fontSize="small" />,
                section: sectionTitle,
            },
            {
                label: 'Branch Staff',
                to: '/restaurant/staff',
                icon: <GroupOutlinedIcon fontSize="small" />,
                section: sectionTitle,
                adminOnly: true,
            },
            {
                label: 'Branch Settings',
                to: '/restaurant/details',
                icon: <SettingsOutlinedIcon fontSize="small" />,
                section: sectionTitle,
                adminOnly: true,
            },
        ],
        [isBranchManager, sectionTitle],
    );

    const visibleItems = navItems.filter((item) => !item.adminOnly || isBranchManager);

    const normalizedPath =
        location.pathname.endsWith('/') && location.pathname.length > 1
            ? location.pathname.slice(0, -1)
            : location.pathname;
    const currentMeta = BRANCH_PAGE_META[normalizedPath] ?? {
        title: 'Branch Portal',
        subtitle: 'Manage daily branch operations',
    };

    const branchName =
        restaurantData?.restaurant?.name || restaurantData?.restaurant?.ownerId?.name || 'Branch Portal';

    const handleLogout = async (): Promise<void> => {
        const response = await dispatch(logoutUser());
        dispatch(clearRestaurant());
        dispatch(clearMenus());
        dispatch(clearRestaurantOrdersList());
        dispatch(clearOtpTokenTimer());
        if (response.meta.requestStatus !== 'rejected') {
            navigate('/auth/branch');
        }
    };

    const confirmLogout = (): void => {
        showConfirmation({
            title: 'Sign out of Branch Portal?',
            description: 'You can sign back in anytime at /auth/branch.',
            onAgree: handleLogout,
        });
    };

    const isItemActive = (to: string): boolean => {
        if (to === '/restaurant') {
            return normalizedPath === '/restaurant';
        }
        return normalizedPath.startsWith(to);
    };

    return (
        <CollapsiblePortalLayout
            accent="emerald"
            brandTitle={branchName}
            brandBadge={isBranchManager ? 'Admin' : 'Staff'}
            brandSubtitle={isBranchManager ? 'Branch Manager' : 'Branch Executive'}
            brandTo={isBranchManager ? '/restaurant' : '/restaurant/orders'}
            navItems={visibleItems}
            sections={[sectionTitle]}
            isItemActive={isItemActive}
            pageTitle={currentMeta.title}
            pageSubtitle={currentMeta.subtitle}
            roleChipLabel={isBranchManager ? 'Branch Admin' : 'Branch Executive'}
            roleChipIcon={<BadgeOutlinedIcon sx={{ fontSize: 15 }} />}
            roleChipClassName={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                isBranchManager
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
            userName={currentUser?.name || 'Branch Staff'}
            userEmail={currentUser?.email}
            userAvatarUrl={restaurantData?.restaurant?.imageUrl || undefined}
            avatarBgColor={isBranchManager ? '#059669' : '#d97706'}
            avatarFallback={(currentUser?.name?.[0] || currentUser?.email?.[0] || 'B').toUpperCase()}
            onOpenSessions={() => setSessionsOpen(true)}
            onConfirmLogout={confirmLogout}
            storageKey="restro_branch_sidebar_collapsed"
            extraContent={
                <ActiveSessionsModal isOpen={sessionsOpen} onClose={() => setSessionsOpen(false)} />
            }
        />
    );
};

export default BranchLayout;
