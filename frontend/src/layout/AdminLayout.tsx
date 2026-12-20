import React, { useMemo, useState } from 'react';
import { NavigateFunction, useLocation, useNavigate } from 'react-router';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import PeopleOutlineOutlinedIcon from '@mui/icons-material/PeopleOutlineOutlined';
import RestaurantOutlinedIcon from '@mui/icons-material/RestaurantOutlined';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import SupportAgentOutlinedIcon from '@mui/icons-material/SupportAgentOutlined';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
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
import ActiveSessionsModal from '../components/modal/ActiveSessionsModal';
import CollapsiblePortalLayout, { IPortalNavItem } from '../components/layout/CollapsiblePortalLayout';

interface IAdminNavItem extends IPortalNavItem {
    section: 'Overview' | 'Management' | 'Access Control';
    superAdminOnly?: boolean;
}

const ADMIN_PAGE_META: Record<string, { title: string; subtitle: string }> = {
    '/admin': {
        title: 'Executive Overview',
        subtitle: 'Platform performance, partner growth, and revenue snapshot',
    },
    '/admin/reports': {
        title: 'Analytics & Reports',
        subtitle: 'View Today, Week, Month, Year or custom date reports and download CSV or PDF',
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
    '/admin/knowledge-base': {
        title: 'RAG Knowledge Base',
        subtitle: 'Manage FAQ, policy, branch, and menu documents indexed by the customer chatbot',
    },
    '/admin/settings': {
        title: 'Platform Settings',
        subtitle: 'Enable or disable checkout, payment methods, cart, ratings, blogs, and support tickets',
    },
};

const AdminLayout: React.FC = () => {
    const currentUser: IUser | null = useAppSelector((store: RootState) => store.authReducer.authData);
    const location = useLocation();
    const navigate: NavigateFunction = useNavigate();
    const dispatch = useAppDispatch();
    const { showConfirmation } = useConfirmationContext();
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
                label: 'Reports',
                to: '/admin/reports',
                icon: <AssessmentOutlinedIcon fontSize="small" />,
                section: 'Overview',
                superAdminOnly: true,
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
                label: 'Knowledge Base',
                to: '/admin/knowledge-base',
                icon: <AutoStoriesOutlinedIcon fontSize="small" />,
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
            {
                label: 'Settings',
                to: '/admin/settings',
                icon: <SettingsOutlinedIcon fontSize="small" />,
                section: 'Access Control',
                superAdminOnly: true,
            },
        ],
        [],
    );

    const visibleItems = navItems.filter((item) => !item.superAdminOnly || isSuperAdmin);
    const sections = ['Overview', 'Management', ...(isSuperAdmin ? ['Access Control'] : [])];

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

    return (
        <CollapsiblePortalLayout
            accent="indigo"
            brandTitle="Restro"
            brandBadge={isSuperAdmin ? 'HQ' : 'Admin'}
            brandSubtitle="Enterprise Console"
            brandTo="/admin"
            navItems={visibleItems}
            sections={sections}
            isItemActive={isItemActive}
            pageTitle={currentMeta.title}
            pageSubtitle={currentMeta.subtitle}
            roleChipLabel={isSuperAdmin ? 'Super Admin' : 'Admin'}
            roleChipIcon={<AdminPanelSettingsOutlinedIcon sx={{ fontSize: 15 }} />}
            roleChipClassName={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                isSuperAdmin
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
            userName={currentUser?.name || 'Administrator'}
            userEmail={currentUser?.email}
            avatarBgColor={isSuperAdmin ? '#4f46e5' : '#0f172a'}
            avatarFallback={(currentUser?.name?.[0] || currentUser?.email?.[0] || 'A').toUpperCase()}
            onOpenSessions={() => setSessionsOpen(true)}
            onConfirmLogout={confirmLogout}
            storageKey="restro_admin_sidebar_collapsed"
            extraContent={
                <ActiveSessionsModal isOpen={sessionsOpen} onClose={() => setSessionsOpen(false)} />
            }
        />
    );
};

export default AdminLayout;
