import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Link, NavigateFunction, Outlet, useLocation, useNavigate } from 'react-router';
import Avatar from '@mui/material/Avatar';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import LocalMallOutlinedIcon from '@mui/icons-material/LocalMallOutlined';
import MenuBookOutlinedIcon from '@mui/icons-material/MenuBookOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';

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
import PageTransition from '../components/framer-motion/PageTransition';
import ThemeToggle from '../components/common/ThemeToggle';
import { RouteContentSkeleton } from '../components/shimmer';
import ActiveSessionsModal from '../components/modal/ActiveSessionsModal';

interface IBranchNavItem {
    label: string;
    to: string;
    icon: React.ReactNode;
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
    const [mobileOpen, setMobileOpen] = useState<boolean>(false);
    const [sessionsOpen, setSessionsOpen] = useState<boolean>(false);

    const isBranchManager =
        checkRole(UserRole.BRANCH_ADMIN, currentUser?.role) ||
        checkRole(UserRole.RESTAURANT, currentUser?.role);

    useEffect(() => {
        if (!restaurantData && currentUser) {
            dispatch(fetchMyRestaurant());
        }
    }, [dispatch, restaurantData, currentUser]);

    const navItems: IBranchNavItem[] = useMemo(
        () => [
            {
                label: 'Dashboard',
                to: '/restaurant',
                icon: <DashboardOutlinedIcon fontSize="small" />,
                adminOnly: true,
            },
            {
                label: isBranchManager ? 'Orders' : 'Orders Queue',
                to: '/restaurant/orders',
                icon: <LocalMallOutlinedIcon fontSize="small" />,
            },
            {
                label: isBranchManager ? 'Menu Management' : 'Menu Availability',
                to: '/restaurant/menu',
                icon: <MenuBookOutlinedIcon fontSize="small" />,
            },
            {
                label: 'Branch Staff',
                to: '/restaurant/staff',
                icon: <GroupOutlinedIcon fontSize="small" />,
                adminOnly: true,
            },
            {
                label: 'Branch Settings',
                to: '/restaurant/details',
                icon: <SettingsOutlinedIcon fontSize="small" />,
                adminOnly: true,
            },
        ],
        [isBranchManager],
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

    const renderSidebarContent = () => (
        <div className="flex flex-col h-full bg-slate-950 text-slate-100 select-none">
            {/* Brand Header */}
            <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
                <Link
                    to={isBranchManager ? '/restaurant' : '/restaurant/orders'}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 min-w-0"
                >
                    <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/25 shrink-0">
                        <StorefrontOutlinedIcon className="text-white" fontSize="small" />
                    </div>
                    <div className="min-w-0">
                        <div className="text-sm font-bold tracking-tight text-white truncate">
                            {branchName}
                        </div>
                        <p className="text-[11px] text-slate-400 leading-none mt-1">
                            {isBranchManager ? 'Branch Manager' : 'Branch Executive'}
                        </p>
                    </div>
                </Link>
                <div className="lg:hidden">
                    <IconButton
                        size="small"
                        onClick={() => setMobileOpen(false)}
                        sx={{ color: '#94a3b8' }}
                        aria-label="Close navigation menu"
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1.5">
                <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {isBranchManager ? 'Branch Management' : 'Operations Queue'}
                </p>
                {visibleItems.map((item) => {
                    const active = isItemActive(item.to);
                    return (
                        <Link
                            key={item.to}
                            to={item.to}
                            onClick={() => setMobileOpen(false)}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                                active
                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25'
                                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                            }`}
                        >
                            <span className={active ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
                            <span>{item.label}</span>
                        </Link>
                    );
                })}
            </nav>

            {/* User Footer */}
            <div className="p-3 border-t border-slate-800/80">
                <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                            src={restaurantData?.restaurant?.imageUrl || undefined}
                            sx={{
                                width: 34,
                                height: 34,
                                bgcolor: isBranchManager ? '#059669' : '#d97706',
                                fontSize: '0.85rem',
                                fontWeight: 700,
                            }}
                        >
                            {(currentUser?.name?.[0] || currentUser?.email?.[0] || 'B').toUpperCase()}
                        </Avatar>
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                                {currentUser?.name || 'Branch Staff'}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">{currentUser?.email}</p>
                        </div>
                    </div>
                    <Tooltip title="Sign out">
                        <IconButton
                            size="small"
                            onClick={confirmLogout}
                            sx={{
                                color: '#94a3b8',
                                '&:hover': { color: '#f87171', backgroundColor: 'rgba(248, 113, 113, 0.1)' },
                            }}
                            aria-label="Sign out"
                        >
                            <LogoutOutlinedIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen w-full bg-slate-50 flex">
            <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
                {renderSidebarContent()}
            </aside>

            <Drawer
                open={mobileOpen}
                onClose={() => setMobileOpen(false)}
                ModalProps={{ keepMounted: true }}
                PaperProps={{ sx: { width: 264, border: 'none', backgroundColor: '#020617' } }}
            >
                {renderSidebarContent()}
            </Drawer>

            <div className="flex-1 flex flex-col min-w-0">
                <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="lg:hidden">
                                <IconButton
                                    onClick={() => setMobileOpen(true)}
                                    size="small"
                                    sx={{
                                        color: '#334155',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '10px',
                                    }}
                                    aria-label="Open navigation menu"
                                >
                                    <MenuIcon fontSize="small" />
                                </IconButton>
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                                    {currentMeta.title}
                                </h1>
                                <p className="hidden sm:block text-xs text-slate-500 truncate">
                                    {currentMeta.subtitle}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                            <ThemeToggle />
                            <Tooltip title="Active device sessions">
                                <button
                                    type="button"
                                    onClick={() => setSessionsOpen(true)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border border-slate-200 transition-colors"
                                    aria-label="Manage active sessions"
                                >
                                    <DevicesOutlinedIcon sx={{ fontSize: 15 }} />
                                    <span className="hidden sm:inline">Sessions</span>
                                </button>
                            </Tooltip>
                            <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                    isBranchManager
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                            >
                                <BadgeOutlinedIcon sx={{ fontSize: 15 }} />
                                {isBranchManager ? 'Branch Admin' : 'Branch Executive'}
                            </span>

                            <Tooltip title="Sign out">
                                <button
                                    type="button"
                                    onClick={confirmLogout}
                                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors"
                                >
                                    <LogoutOutlinedIcon sx={{ fontSize: 15 }} />
                                    Sign out
                                </button>
                            </Tooltip>
                        </div>
                    </div>
                </header>

                <main className="flex-1">
                    <PageTransition>
                        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                            <Suspense fallback={<RouteContentSkeleton />}>
                                <Outlet />
                            </Suspense>
                        </div>
                    </PageTransition>
                </main>
            </div>
            <ActiveSessionsModal isOpen={sessionsOpen} onClose={() => setSessionsOpen(false)} />
        </div>
    );
};

export default BranchLayout;
