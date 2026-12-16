import React, { Suspense, useMemo, useState } from 'react';
import { Link, NavigateFunction, Outlet, useLocation, useNavigate } from 'react-router';
import Avatar from '@mui/material/Avatar';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import PeopleOutlineOutlinedIcon from '@mui/icons-material/PeopleOutlineOutlined';
import RestaurantOutlinedIcon from '@mui/icons-material/RestaurantOutlined';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import SupportAgentOutlinedIcon from '@mui/icons-material/SupportAgentOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import { useAppDispatch, useAppSelector } from '../redux/hooks';
import { RootState } from '../redux/store';
import { IUser, UserRole } from '../types';
import { checkRole } from '../utils';
import { useConfirmationContext } from '../context/confirmationContext';
import { logoutUser } from '../redux/thunk/authThunk';
import { clearAdminDashboard } from '../redux/slice/dashboardSlice';
import { clearUserProfileList } from '../redux/slice/profileSlice';
import { clearRestaurantList } from '../redux/slice/restaurantSlice';
import { clearOtpTokenTimer } from '../redux/slice/otpTokenSlice';
import PageTransition from '../components/framer-motion/PageTransition';
import ThemeToggle from '../components/common/ThemeToggle';
import { RouteContentSkeleton } from '../components/shimmer';
import ActiveSessionsModal from '../components/modal/ActiveSessionsModal';

interface IAdminNavItem {
    label: string;
    to: string;
    icon: React.ReactNode;
    section: 'Overview' | 'Management' | 'Access Control';
    superAdminOnly?: boolean;
}

const ADMIN_PAGE_META: Record<string, { title: string; subtitle: string }> = {
    '/admin': {
        title: 'Executive Overview',
        subtitle: 'Platform performance, partner growth, and revenue snapshot',
    },
    '/admin/users': {
        title: 'Customer Directory',
        subtitle: 'Monitor customer accounts, verification status, and access state',
    },
    '/admin/restaurants': {
        title: 'Branches & Staff',
        subtitle: 'Add restaurant branches and manage branch admins and branch executives',
    },
    '/admin/products': {
        title: 'Global Products',
        subtitle: 'Add catalog items for all branches and inspect per-branch availability',
    },
    '/admin/roles-permissions': {
        title: 'RBAC & Staff Console',
        subtitle: 'Configure role permissions, user-level overrides, and company staff',
    },
    '/admin/event-logs': {
        title: 'Company Event Logs',
        subtitle: 'Audit trail of all company user sign-ins and mutating actions',
    },
    '/admin/support': {
        title: 'Contact Us & Support Tickets',
        subtitle: 'Review public Contact Us messages and resolve logged-in customer tickets',
    },
    '/admin/blogs': {
        title: 'Blog Studio',
        subtitle: 'Select templates and publish rich editorial, recipe, and announcement posts',
    },
};

const AdminLayout: React.FC = () => {
    const currentUser: IUser | null = useAppSelector((store: RootState) => store.authReducer.authData);
    const location = useLocation();
    const navigate: NavigateFunction = useNavigate();
    const dispatch = useAppDispatch();
    const { showConfirmation } = useConfirmationContext();
    const [mobileOpen, setMobileOpen] = useState<boolean>(false);
    const [sessionsOpen, setSessionsOpen] = useState<boolean>(false);

    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, currentUser?.role);

    const navItems: IAdminNavItem[] = useMemo(
        () => [
            {
                label: 'Dashboard',
                to: '/admin',
                icon: <DashboardOutlinedIcon fontSize="small" />,
                section: 'Overview',
            },
            {
                label: 'Customers',
                to: '/admin/users',
                icon: <PeopleOutlineOutlinedIcon fontSize="small" />,
                section: 'Management',
            },
            {
                label: 'Branches',
                to: '/admin/restaurants',
                icon: <RestaurantOutlinedIcon fontSize="small" />,
                section: 'Management',
            },
            {
                label: 'Products',
                to: '/admin/products',
                icon: <FastfoodOutlinedIcon fontSize="small" />,
                section: 'Management',
                superAdminOnly: true,
            },
            {
                label: 'Contact & Tickets',
                to: '/admin/support',
                icon: <SupportAgentOutlinedIcon fontSize="small" />,
                section: 'Management',
                superAdminOnly: true,
            },
            {
                label: 'Blog Studio',
                to: '/admin/blogs',
                icon: <ArticleOutlinedIcon fontSize="small" />,
                section: 'Management',
                superAdminOnly: true,
            },
            {
                label: 'Roles & Staff',
                to: '/admin/roles-permissions',
                icon: <SecurityOutlinedIcon fontSize="small" />,
                section: 'Access Control',
                superAdminOnly: true,
            },
            {
                label: 'Event Logs',
                to: '/admin/event-logs',
                icon: <HistoryOutlinedIcon fontSize="small" />,
                section: 'Access Control',
                superAdminOnly: true,
            },
        ],
        [],
    );

    const visibleItems = navItems.filter((item) => !item.superAdminOnly || isSuperAdmin);
    const sections: Array<'Overview' | 'Management' | 'Access Control'> = [
        'Overview',
        'Management',
        ...(isSuperAdmin ? (['Access Control'] as const) : []),
    ];

    const normalizedPath =
        location.pathname.endsWith('/') && location.pathname.length > 1
            ? location.pathname.slice(0, -1)
            : location.pathname;
    const currentMeta = ADMIN_PAGE_META[normalizedPath] ?? {
        title: 'Admin Console',
        subtitle: 'Manage platform operations and access controls',
    };

    const handleLogout = async (): Promise<void> => {
        const response = await dispatch(logoutUser());
        dispatch(clearAdminDashboard());
        dispatch(clearUserProfileList());
        dispatch(clearRestaurantList());
        dispatch(clearOtpTokenTimer());
        if (response.meta.requestStatus !== 'rejected') {
            navigate('/auth/super-admin');
        }
    };

    const confirmLogout = (): void => {
        showConfirmation({
            title: 'Sign out of Admin Console?',
            description: 'You will need to authenticate again to manage platform controls.',
            onAgree: handleLogout,
        });
    };

    const isItemActive = (to: string): boolean => {
        if (to === '/admin') {
            return normalizedPath === '/admin';
        }
        return normalizedPath.startsWith(to);
    };

    const renderSidebarContent = () => (
        <div className="flex flex-col h-full bg-slate-950 text-slate-100 select-none">
            {/* Brand Header */}
            <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800/80">
                <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 group"
                >
                    <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/25">
                        <StorefrontOutlinedIcon className="text-white" fontSize="small" />
                    </div>
                    <div>
                        <div className="text-base font-bold tracking-tight text-white flex items-center gap-2">
                            Restro
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                                {isSuperAdmin ? 'HQ' : 'Admin'}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-none mt-0.5">Enterprise Console</p>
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

            {/* Navigation Sections */}
            <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
                {sections.map((section) => {
                    const sectionItems = visibleItems.filter((item) => item.section === section);
                    if (sectionItems.length === 0) return null;
                    return (
                        <div key={section}>
                            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                {section}
                            </p>
                            <div className="space-y-1">
                                {sectionItems.map((item) => {
                                    const active = isItemActive(item.to);
                                    return (
                                        <Link
                                            key={item.to}
                                            to={item.to}
                                            onClick={() => setMobileOpen(false)}
                                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                                                active
                                                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                                                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                                            }`}
                                        >
                                            <span className={active ? 'text-white' : 'text-slate-400'}>
                                                {item.icon}
                                            </span>
                                            <span>{item.label}</span>
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </nav>

            {/* User Footer */}
            <div className="p-3 border-t border-slate-800/80">
                <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                            sx={{
                                width: 34,
                                height: 34,
                                bgcolor: isSuperAdmin ? '#4f46e5' : '#0f172a',
                                fontSize: '0.85rem',
                                fontWeight: 700,
                            }}
                        >
                            {(currentUser?.name?.[0] || currentUser?.email?.[0] || 'A').toUpperCase()}
                        </Avatar>
                        <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                                {currentUser?.name || 'Administrator'}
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
            {/* Desktop Fixed Sidebar */}
            <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
                {renderSidebarContent()}
            </aside>

            {/* Mobile Drawer Sidebar */}
            <Drawer
                open={mobileOpen}
                onClose={() => setMobileOpen(false)}
                ModalProps={{ keepMounted: true }}
                PaperProps={{ sx: { width: 264, border: 'none', backgroundColor: '#020617' } }}
            >
                {renderSidebarContent()}
            </Drawer>

            {/* Right Main Content Column */}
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
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
                                    aria-label="Manage active sessions"
                                >
                                    <DevicesOutlinedIcon sx={{ fontSize: 15 }} />
                                    <span className="hidden sm:inline">Sessions</span>
                                </button>
                            </Tooltip>
                            <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                    isSuperAdmin
                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                        : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                            >
                                <AdminPanelSettingsOutlinedIcon sx={{ fontSize: 15 }} />
                                {isSuperAdmin ? 'Super Admin' : 'Admin'}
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

export default AdminLayout;
