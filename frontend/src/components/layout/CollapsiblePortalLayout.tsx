import React, { Suspense, useEffect, useState } from 'react';
import { Link, Outlet } from 'react-router';
import Avatar from '@mui/material/Avatar';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import PageTransition from '../framer-motion/PageTransition';
import ThemeToggle from '../common/ThemeToggle';
import { RouteContentSkeleton } from '../shimmer';

export interface IPortalNavItem {
    label: string;
    to: string;
    icon: React.ReactNode;
    section: string;
}

interface CollapsiblePortalLayoutProps {
    accent: 'indigo' | 'emerald';
    brandTitle: string;
    brandBadge?: string;
    brandSubtitle: string;
    brandTo: string;
    navItems: IPortalNavItem[];
    sections: string[];
    isItemActive: (to: string) => boolean;
    pageTitle: string;
    pageSubtitle: string;
    roleChipLabel: string;
    roleChipIcon: React.ReactNode;
    roleChipClassName: string;
    userName: string;
    userEmail?: string;
    userAvatarUrl?: string;
    avatarBgColor: string;
    avatarFallback: string;
    onOpenSessions: () => void;
    onConfirmLogout: () => void;
    storageKey?: string;
    extraContent?: React.ReactNode;
}

const TOOLTIP_SLOT_PROPS = {
    tooltip: {
        sx: {
            bgcolor: '#0f172a',
            color: '#f8fafc',
            border: '1px solid rgba(148, 163, 184, 0.25)',
            borderRadius: '10px',
            boxShadow: '0 10px 28px rgba(2, 6, 23, 0.45)',
            px: 1.5,
            py: 0.75,
        },
    },
    arrow: {
        sx: {
            color: '#0f172a',
        },
    },
};

const CollapsiblePortalLayout: React.FC<CollapsiblePortalLayoutProps> = ({
    accent,
    brandTitle,
    brandBadge,
    brandSubtitle,
    brandTo,
    navItems,
    sections,
    isItemActive,
    pageTitle,
    pageSubtitle,
    roleChipLabel,
    roleChipIcon,
    roleChipClassName,
    userName,
    userEmail,
    userAvatarUrl,
    avatarBgColor,
    avatarFallback,
    onOpenSessions,
    onConfirmLogout,
    storageKey = 'restro_portal_sidebar_collapsed',
    extraContent,
}) => {
    const [mobileOpen, setMobileOpen] = useState<boolean>(false);
    const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
        try {
            return localStorage.getItem(storageKey) === 'true';
        } catch {
            return false;
        }
    });

    useEffect(() => {
        try {
            localStorage.setItem(storageKey, String(isCollapsed));
        } catch {
            // Ignore storage errors in restricted contexts
        }
    }, [isCollapsed, storageKey]);

    const isIndigo = accent === 'indigo';
    const brandGradientClass = isIndigo
        ? 'from-indigo-500 to-violet-600 shadow-indigo-500/25'
        : 'from-emerald-500 to-teal-600 shadow-emerald-500/25';
    const activeItemClass = isIndigo
        ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-600/25'
        : 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/25';
    const sessionsHoverClass = isIndigo
        ? 'hover:text-indigo-600 hover:bg-indigo-50'
        : 'hover:text-emerald-700 hover:bg-emerald-50';
    const topGlowGradient = isIndigo
        ? 'radial-gradient(circle at 20% 0%, rgba(99, 102, 241, 0.16), transparent 45%)'
        : 'radial-gradient(circle at 20% 0%, rgba(16, 185, 129, 0.16), transparent 45%)';

    const renderSidebarContent = (collapsed: boolean) => (
        <div
            className="flex flex-col h-full bg-slate-950 text-slate-100 select-none border-r border-slate-800/80 relative"
            style={{ backgroundImage: topGlowGradient }}
        >
            {/* Brand Header + Sidebar Hamburger Toggle */}
            <div
                className={`flex items-center border-b border-slate-800/80 transition-all duration-200 ${
                    collapsed ? 'justify-center px-2 py-4' : 'justify-between gap-2 px-4 py-4'
                }`}
            >
                {!collapsed && (
                    <Link
                        to={brandTo}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-3 min-w-0 group"
                    >
                        <div
                            className={`h-9 w-9 rounded-xl bg-gradient-to-br ${brandGradientClass} flex items-center justify-center shadow-lg shrink-0 transition-transform duration-200 group-hover:scale-105`}
                        >
                            <StorefrontOutlinedIcon className="text-white" fontSize="small" />
                        </div>
                        <div className="min-w-0">
                            <div className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5 truncate">
                                <span className="truncate">{brandTitle}</span>
                                {brandBadge && (
                                    <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 shrink-0">
                                        {brandBadge}
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] text-slate-400 leading-none mt-1 truncate">
                                {brandSubtitle}
                            </p>
                        </div>
                    </Link>
                )}

                {/* Desktop Hamburger Collapse / Expand Toggle inside Left Sidebar */}
                <div className="hidden lg:block shrink-0">
                    <Tooltip
                        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        placement={collapsed ? 'right' : 'bottom'}
                        arrow
                        slotProps={TOOLTIP_SLOT_PROPS}
                    >
                        <IconButton
                            size="small"
                            onClick={() => setIsCollapsed((prev) => !prev)}
                            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                            sx={{
                                color: '#cbd5e1',
                                border: '1px solid rgba(148, 163, 184, 0.2)',
                                backgroundColor: 'rgba(15, 23, 42, 0.7)',
                                borderRadius: '10px',
                                width: 34,
                                height: 34,
                                '&:hover': {
                                    color: '#ffffff',
                                    backgroundColor: 'rgba(51, 65, 85, 0.65)',
                                    borderColor: 'rgba(148, 163, 184, 0.4)',
                                },
                            }}
                        >
                            <MenuIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </div>

                {/* Mobile Close Button */}
                <div className="lg:hidden shrink-0">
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

            {/* Navigation Items */}
            <nav
                className={`flex-1 overflow-y-auto overflow-x-hidden py-5 ${
                    collapsed ? 'px-2.5 space-y-4' : 'px-3 space-y-6'
                }`}
            >
                {sections.map((section, sectionIndex) => {
                    const sectionItems = navItems.filter((item) => item.section === section);
                    if (sectionItems.length === 0) return null;

                    return (
                        <div key={section}>
                            {collapsed ? (
                                sectionIndex > 0 && <div className="mx-2 mb-3 border-t border-slate-800/80" />
                            ) : (
                                <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    {section}
                                </p>
                            )}

                            <div className="space-y-1.5">
                                {sectionItems.map((item) => {
                                    const active = isItemActive(item.to);
                                    const navLink = (
                                        <Link
                                            key={item.to}
                                            to={item.to}
                                            onClick={() => setMobileOpen(false)}
                                            aria-label={item.label}
                                            className={`group relative flex items-center rounded-xl text-sm font-medium transition-all duration-150 ${
                                                collapsed ? 'justify-center p-2.5' : 'gap-3 px-3 py-2.5'
                                            } ${
                                                active
                                                    ? activeItemClass
                                                    : 'text-slate-300 hover:bg-slate-900/90 hover:text-white'
                                            }`}
                                        >
                                            {active && collapsed && (
                                                <span className="absolute -left-2.5 top-2 bottom-2 w-1 rounded-r-full bg-white/90" />
                                            )}
                                            <span
                                                className={`shrink-0 transition-transform duration-150 ${
                                                    collapsed ? 'group-hover:scale-110' : ''
                                                } ${active ? 'text-white' : 'text-slate-400 group-hover:text-white'}`}
                                            >
                                                {item.icon}
                                            </span>
                                            {!collapsed && <span className="truncate">{item.label}</span>}
                                        </Link>
                                    );

                                    if (!collapsed) return navLink;

                                    return (
                                        <Tooltip
                                            key={item.to}
                                            placement="right"
                                            arrow
                                            enterDelay={60}
                                            leaveDelay={0}
                                            slotProps={TOOLTIP_SLOT_PROPS}
                                            title={
                                                <div className="py-0.5">
                                                    <div className="text-xs font-semibold text-white">
                                                        {item.label}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400">
                                                        {item.section}
                                                    </div>
                                                </div>
                                            }
                                        >
                                            <div className="w-full">{navLink}</div>
                                        </Tooltip>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </nav>

            {/* User Footer */}
            <div className="p-3 border-t border-slate-800/80">
                {collapsed ? (
                    <div className="flex flex-col items-center gap-2.5 py-1">
                        <Tooltip
                            placement="right"
                            arrow
                            slotProps={TOOLTIP_SLOT_PROPS}
                            title={
                                <div className="py-0.5">
                                    <div className="text-xs font-semibold text-white">{userName}</div>
                                    {userEmail && (
                                        <div className="text-[10px] text-slate-400">{userEmail}</div>
                                    )}
                                </div>
                            }
                        >
                            <Avatar
                                src={userAvatarUrl || undefined}
                                sx={{
                                    width: 36,
                                    height: 36,
                                    bgcolor: avatarBgColor,
                                    fontSize: '0.85rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                }}
                            >
                                {avatarFallback}
                            </Avatar>
                        </Tooltip>
                        <Tooltip title="Sign out" placement="right" arrow slotProps={TOOLTIP_SLOT_PROPS}>
                            <IconButton
                                size="small"
                                onClick={onConfirmLogout}
                                sx={{
                                    color: '#94a3b8',
                                    '&:hover': {
                                        color: '#f87171',
                                        backgroundColor: 'rgba(248, 113, 113, 0.12)',
                                    },
                                }}
                                aria-label="Sign out"
                            >
                                <LogoutOutlinedIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    </div>
                ) : (
                    <div className="rounded-xl bg-slate-900/90 border border-slate-800 p-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar
                                src={userAvatarUrl || undefined}
                                sx={{
                                    width: 34,
                                    height: 34,
                                    bgcolor: avatarBgColor,
                                    fontSize: '0.85rem',
                                    fontWeight: 700,
                                }}
                            >
                                {avatarFallback}
                            </Avatar>
                            <div className="min-w-0">
                                <p className="text-xs font-semibold text-white truncate">{userName}</p>
                                <p className="text-[11px] text-slate-400 truncate">{userEmail}</p>
                            </div>
                        </div>
                        <Tooltip title="Sign out" arrow slotProps={TOOLTIP_SLOT_PROPS}>
                            <IconButton
                                size="small"
                                onClick={onConfirmLogout}
                                sx={{
                                    color: '#94a3b8',
                                    '&:hover': {
                                        color: '#f87171',
                                        backgroundColor: 'rgba(248, 113, 113, 0.12)',
                                    },
                                }}
                                aria-label="Sign out"
                            >
                                <LogoutOutlinedIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="min-h-screen w-full bg-slate-50 flex">
            {/* Desktop Collapsible Left Sidebar */}
            <aside
                className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ease-out ${
                    isCollapsed ? 'w-[78px]' : 'w-64'
                }`}
            >
                {renderSidebarContent(isCollapsed)}
            </aside>

            {/* Mobile Drawer Sidebar */}
            <Drawer
                open={mobileOpen}
                onClose={() => setMobileOpen(false)}
                ModalProps={{ keepMounted: true }}
                PaperProps={{ sx: { width: 264, border: 'none', backgroundColor: '#020617' } }}
            >
                {renderSidebarContent(false)}
            </Drawer>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0">
                <header className="sticky top-0 z-30 bg-white/85 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="lg:hidden">
                                <IconButton
                                    onClick={() => setMobileOpen(true)}
                                    size="small"
                                    sx={{
                                        color: (theme) =>
                                            theme.palette.mode === 'dark' ? '#cbd5e1' : '#334155',
                                        border: '1px solid',
                                        borderColor: 'divider',
                                        borderRadius: '10px',
                                    }}
                                    aria-label="Open navigation menu"
                                >
                                    <MenuIcon fontSize="small" />
                                </IconButton>
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                                    {pageTitle}
                                </h1>
                                <p className="hidden sm:block text-xs text-slate-500 truncate">
                                    {pageSubtitle}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                            <ThemeToggle />
                            <Tooltip title="Active device sessions">
                                <button
                                    type="button"
                                    onClick={onOpenSessions}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 border border-slate-200 transition-colors cursor-pointer ${sessionsHoverClass}`}
                                    aria-label="Manage active sessions"
                                >
                                    <DevicesOutlinedIcon sx={{ fontSize: 15 }} />
                                    <span className="hidden sm:inline">Sessions</span>
                                </button>
                            </Tooltip>

                            <span className={roleChipClassName}>
                                {roleChipIcon}
                                {roleChipLabel}
                            </span>

                            <Tooltip title="Sign out">
                                <button
                                    type="button"
                                    onClick={onConfirmLogout}
                                    className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 transition-colors cursor-pointer"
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

            {extraContent}
        </div>
    );
};

export default CollapsiblePortalLayout;
