import { useEffect, useState } from 'react';
import { Link, NavigateFunction, useLocation, useNavigate } from 'react-router';
import Avatar from '@mui/material/Avatar';
import Tooltip from '@mui/material/Tooltip';
import LogoutIcon from '@mui/icons-material/Logout';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import LocalMallOutlinedIcon from '@mui/icons-material/LocalMallOutlined';
import AccountCircleOutlinedIcon from '@mui/icons-material/AccountCircleOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import ArticleOutlinedIcon from '@mui/icons-material/ArticleOutlined';

import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { useConfirmationContext } from '../../context/confirmationContext';
import { IUser, UserRole } from '../../types';
import { checkRole, isActiveLink } from '../../utils';
import MobileDrawer from '../drawer/MobileDrawer';
import ThemeToggle from '../common/ThemeToggle';
import ActiveSessionsModal from '../modal/ActiveSessionsModal';
import { INavItems } from '../../types/navbar';
import { clearProfile } from '../../redux/slice/profileSlice';
import { clearMenus } from '../../redux/slice/menusSlice';
import { clearCart } from '../../redux/slice/cartSlice';
import { clearOtpTokenTimer } from '../../redux/slice/otpTokenSlice';
import { getPublicPlatformFeaturesApi } from '../../api/apiMethods/featureSettings';
import { logoutUser } from '../../redux/thunk/authThunk';

interface INavBarProps {
    currentUser: IUser | null;
}

const NavBar: React.FC<INavBarProps> = ({ currentUser }) => {
    const [sessionsOpen, setSessionsOpen] = useState<boolean>(false);
    const [blogsEnabled, setBlogsEnabled] = useState<boolean>(true);
    const [supportTicketsEnabled, setSupportTicketsEnabled] = useState<boolean>(true);

    useEffect(() => {
        let mounted = true;
        void getPublicPlatformFeaturesApi()
            .then((res) => {
                if (mounted && res.data) {
                    setBlogsEnabled(res.data.blogsEnabled);
                    setSupportTicketsEnabled(res.data.supportTicketsEnabled);
                }
            })
            .catch(() => undefined);
        return () => {
            mounted = false;
        };
    }, []);
    const { showConfirmation } = useConfirmationContext();
    const { myProfile } = useAppSelector((store) => store.profileReducer);
    const location = useLocation();
    const navigate: NavigateFunction = useNavigate();
    const dispatch = useAppDispatch();

    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, currentUser?.role);
    const isAdmin = isSuperAdmin || checkRole(UserRole.ADMIN, currentUser?.role);
    const isBranchStaff =
        checkRole(UserRole.BRANCH_ADMIN, currentUser?.role) ||
        checkRole(UserRole.BRANCH_EXECUTIVE, currentUser?.role) ||
        checkRole(UserRole.RESTAURANT, currentUser?.role);
    const isUser = checkRole(UserRole.USER, currentUser?.role);

    const handleLogout = async (): Promise<void> => {
        const response = await dispatch(logoutUser());
        dispatch(clearProfile());
        dispatch(clearMenus());
        dispatch(clearCart());
        dispatch(clearOtpTokenTimer());
        if (response.meta.requestStatus !== 'rejected') {
            navigate('/auth');
        }
    };

    const navItems: INavItems[] = [
        { name: 'Home', to: '/', value: 'Home', icon: <HomeOutlinedIcon /> },
        ...(blogsEnabled
            ? [{ name: 'Blog', to: '/blogs', value: 'Blog', icon: <ArticleOutlinedIcon /> }]
            : []),
        ...(isUser
            ? [
                  { name: 'Profile', to: '/profile', value: 'Profile', icon: <AccountCircleOutlinedIcon /> },
                  { name: 'Orders', to: '/orders', value: 'Orders', icon: <LocalMallOutlinedIcon /> },
                  ...(supportTicketsEnabled
                      ? [
                            {
                                name: 'Raise a Ticket',
                                to: '/raise-ticket',
                                value: 'Raise a Ticket',
                                icon: <ConfirmationNumberOutlinedIcon />,
                            },
                        ]
                      : []),
              ]
            : [
                  {
                      name: 'Contact Us',
                      to: '/contact-us',
                      value: 'Contact Us',
                      icon: <MailOutlineIcon />,
                  },
              ]),
    ];

    const handleLogoutButton = (): void => {
        showConfirmation({
            title: 'Do you want to logout',
            description: 'Are you sure?',
            onAgree: handleLogout,
            closeText: 'No',
            okayText: 'Yes logout',
        });
    };

    const consoleRoute = isAdmin
        ? '/admin'
        : isBranchStaff
          ? checkRole(UserRole.BRANCH_EXECUTIVE, currentUser?.role)
              ? '/restaurant/orders'
              : '/restaurant'
          : null;
    const showConsoleShortcut = Boolean(currentUser && !isUser && consoleRoute);

    const mobileNavItems: INavItems[] =
        showConsoleShortcut && consoleRoute
            ? [
                  ...navItems,
                  {
                      name: 'Go to Console',
                      to: consoleRoute,
                      value: 'Go to Console',
                      icon: <DashboardOutlinedIcon />,
                  },
              ]
            : navItems;

    return (
        <div className="bg-slate-950/95 backdrop-blur-md border-b border-slate-800/80 text-white">
            <div className="max-w-7xl px-4 sm:px-6 lg:px-8 mx-auto">
                <div className="flex items-center justify-between h-16">
                    <Link to="/" className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/25">
                            <StorefrontOutlinedIcon className="text-slate-950" fontSize="small" />
                        </div>
                        <span className="font-extrabold text-xl tracking-tight text-white">
                            Restro<span className="text-amber-400">.</span>
                        </span>
                    </Link>

                    {/* Desktop Navigation */}
                    <div className="hidden md:flex gap-5 items-center">
                        {navItems.map((item) => (
                            <Link
                                key={item.to}
                                to={item.to}
                                className={`text-sm font-medium transition-colors hover:text-amber-400 ${
                                    isActiveLink(location, item.to) ? 'text-amber-400' : 'text-slate-300'
                                }`}
                            >
                                {item.value}
                            </Link>
                        ))}

                        <ThemeToggle variant="navbar" />

                        {!currentUser ? (
                            <div className="flex items-center gap-3">
                                <Link
                                    to="/auth"
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:from-amber-300 hover:to-orange-400 shadow-lg shadow-orange-500/20 transition-all"
                                >
                                    Sign In / Order Now
                                </Link>
                            </div>
                        ) : (
                            <div className="flex items-center gap-4">
                                {showConsoleShortcut && consoleRoute && (
                                    <Link
                                        to={consoleRoute}
                                        className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 hover:bg-indigo-500/30 transition-colors"
                                    >
                                        Go to Console
                                    </Link>
                                )}
                                <Avatar
                                    src={isUser ? myProfile?.imageUrl : undefined}
                                    sx={{
                                        width: 34,
                                        height: 34,
                                        bgcolor: '#f59e0b',
                                        color: '#0f172a',
                                        fontWeight: 700,
                                    }}
                                >
                                    {(currentUser.name?.[0] || 'U').toUpperCase()}
                                </Avatar>
                                <Tooltip title="Active device sessions">
                                    <button
                                        type="button"
                                        onClick={() => setSessionsOpen(true)}
                                        className="text-slate-300 hover:text-amber-400 transition-colors"
                                        aria-label="Manage active sessions"
                                    >
                                        <DevicesOutlinedIcon fontSize="small" />
                                    </button>
                                </Tooltip>
                                <button
                                    type="button"
                                    onClick={handleLogoutButton}
                                    className="text-slate-300 hover:text-rose-400 transition-colors"
                                    aria-label="Logout"
                                >
                                    <LogoutIcon fontSize="small" />
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Mobile Menu */}
                    <div className="md:hidden flex items-center gap-2">
                        <ThemeToggle variant="navbar" />
                        {currentUser && (
                            <button
                                type="button"
                                onClick={() => setSessionsOpen(true)}
                                className="p-1.5 text-slate-300 hover:text-amber-400 transition-colors"
                                aria-label="Manage active sessions"
                            >
                                <DevicesOutlinedIcon fontSize="small" />
                            </button>
                        )}
                        {!currentUser ? (
                            <Link
                                to="/auth"
                                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950"
                            >
                                Sign In
                            </Link>
                        ) : (
                            <MobileDrawer
                                anchor="right"
                                navItems={mobileNavItems}
                                handleLogoutButton={handleLogoutButton}
                            />
                        )}
                    </div>
                </div>
            </div>
            <ActiveSessionsModal isOpen={sessionsOpen} onClose={() => setSessionsOpen(false)} />
        </div>
    );
};

export default NavBar;
