import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import Avatar from '@mui/material/Avatar';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import { useThemeMode } from '../../context/themeContext';

export interface IProfileQuickLink {
    label: string;
    to: string;
    icon: React.ReactNode;
}

interface IProfileMenuDropdownProps {
    userName: string;
    userEmail?: string;
    avatarUrl?: string;
    avatarBgColor?: string;
    avatarTextColor?: string;
    avatarFallback?: string;
    roleLabel?: string;
    variant?: 'navbar' | 'header';
    quickLinks?: IProfileQuickLink[];
    onOpenSessions: () => void;
    onLogout: () => void;
    logoutLabel?: string;
}

const ProfileMenuDropdown: React.FC<IProfileMenuDropdownProps> = ({
    userName,
    userEmail,
    avatarUrl,
    avatarBgColor = '#f59e0b',
    avatarTextColor = '#0f172a',
    avatarFallback,
    roleLabel,
    variant = 'navbar',
    quickLinks = [],
    onOpenSessions,
    onLogout,
    logoutLabel = 'Logout',
}) => {
    const [open, setOpen] = useState<boolean>(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const { isDark, toggleTheme } = useThemeMode();
    const location = useLocation();

    useEffect(() => {
        setOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        if (!open) return;

        const handleMouseDown = (event: MouseEvent): void => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent): void => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleMouseDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [open]);

    const resolvedFallback = (avatarFallback || userName?.[0] || 'U').toUpperCase();

    const triggerClass =
        variant === 'navbar'
            ? open
                ? 'border-amber-400/70 bg-slate-800/90'
                : 'border-slate-700/80 bg-slate-900/70 hover:border-amber-400/50 hover:bg-slate-800/80'
            : isDark
              ? open
                  ? 'border-indigo-400/70 bg-slate-800 text-slate-100'
                  : 'border-slate-700 bg-slate-800/80 text-slate-200 hover:border-slate-600 hover:bg-slate-800'
              : open
                ? 'border-slate-400 bg-slate-100 text-slate-800'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50';

    const chevronClass =
        variant === 'navbar'
            ? open
                ? 'rotate-180 text-amber-400'
                : 'text-slate-300 group-hover:text-amber-300'
            : isDark
              ? open
                  ? 'rotate-180 text-indigo-400'
                  : 'text-slate-300 group-hover:text-white'
              : open
                ? 'rotate-180 text-slate-800'
                : 'text-slate-500 group-hover:text-slate-800';

    const itemBaseClass = `w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left cursor-pointer ${
        isDark ? 'text-slate-200 hover:bg-slate-800/90' : 'text-slate-700 hover:bg-slate-100'
    }`;

    return (
        <div className="relative" ref={containerRef}>
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label="Open profile menu"
                className={`group flex items-center gap-1.5 rounded-full p-0.5 pr-2 border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${triggerClass}`}
            >
                <Avatar
                    src={avatarUrl || undefined}
                    sx={{
                        width: 34,
                        height: 34,
                        bgcolor: avatarBgColor,
                        color: avatarTextColor,
                        fontWeight: 700,
                        fontSize: '0.85rem',
                    }}
                >
                    {resolvedFallback}
                </Avatar>
                <KeyboardArrowDownIcon
                    fontSize="small"
                    className={`transition-transform duration-200 ${chevronClass}`}
                />
            </button>

            {open && (
                <div
                    role="menu"
                    aria-label="Profile options"
                    className={`absolute right-0 mt-2.5 w-64 rounded-2xl border shadow-2xl p-2 z-50 origin-top-right ${
                        isDark
                            ? 'bg-slate-900 border-slate-700/90 text-slate-100 shadow-black/60'
                            : 'bg-white border-slate-200 text-slate-800 shadow-slate-900/15'
                    }`}
                >
                    {/* User Identity Header */}
                    <div
                        className={`flex items-center gap-3 px-3 py-2.5 mb-1.5 rounded-xl ${
                            isDark ? 'bg-slate-800/60' : 'bg-slate-50'
                        }`}
                    >
                        <Avatar
                            src={avatarUrl || undefined}
                            sx={{
                                width: 38,
                                height: 38,
                                bgcolor: avatarBgColor,
                                color: avatarTextColor,
                                fontWeight: 700,
                                fontSize: '0.95rem',
                            }}
                        >
                            {resolvedFallback}
                        </Avatar>
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold truncate">{userName}</p>
                            {userEmail && (
                                <p
                                    className={`text-xs truncate ${
                                        isDark ? 'text-slate-400' : 'text-slate-500'
                                    }`}
                                >
                                    {userEmail}
                                </p>
                            )}
                            {roleLabel && (
                                <span
                                    className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-semibold tracking-wide uppercase ${
                                        isDark
                                            ? 'bg-amber-500/15 text-amber-300 border border-amber-400/20'
                                            : 'bg-amber-100 text-amber-800'
                                    }`}
                                >
                                    {roleLabel}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Optional Quick Links */}
                    {quickLinks.map((link) => (
                        <Link
                            key={link.to}
                            to={link.to}
                            role="menuitem"
                            onClick={() => setOpen(false)}
                            className={itemBaseClass}
                        >
                            <span className="flex items-center gap-2.5">
                                {link.icon}
                                <span>{link.label}</span>
                            </span>
                        </Link>
                    ))}

                    {/* Theme Mode Switch */}
                    <button type="button" role="menuitem" onClick={toggleTheme} className={itemBaseClass}>
                        <span className="flex items-center gap-2.5">
                            {isDark ? (
                                <LightModeOutlinedIcon fontSize="small" className="text-amber-400" />
                            ) : (
                                <DarkModeOutlinedIcon fontSize="small" className="text-indigo-500" />
                            )}
                            <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
                        </span>
                        <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                isDark
                                    ? 'bg-slate-800 text-amber-300 border border-slate-700'
                                    : 'bg-slate-200 text-slate-700'
                            }`}
                        >
                            {isDark ? 'Dark' : 'Light'}
                        </span>
                    </button>

                    {/* Active Device Sessions */}
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            onOpenSessions();
                        }}
                        className={itemBaseClass}
                    >
                        <span className="flex items-center gap-2.5">
                            <DevicesOutlinedIcon fontSize="small" className="text-sky-400" />
                            <span>Active Sessions</span>
                        </span>
                    </button>

                    <div className={`my-1.5 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'}`} />

                    {/* Sign Out */}
                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            onLogout();
                        }}
                        className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors text-left cursor-pointer ${
                            isDark ? 'text-rose-400 hover:bg-rose-500/15' : 'text-rose-600 hover:bg-rose-50'
                        }`}
                    >
                        <LogoutIcon fontSize="small" />
                        <span>{logoutLabel}</span>
                    </button>
                </div>
            )}
        </div>
    );
};

export default ProfileMenuDropdown;
