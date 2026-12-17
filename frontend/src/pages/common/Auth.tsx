import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { CircularProgress } from '@mui/material';
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import { CredentialResponse, GoogleLogin } from '@react-oauth/google';

import { checkRole, hotToastMessage } from '../../utils';
import { signInSchema, signUpSchema, validateWithSchema } from '../../schema';
import { useAppDispatch } from '../../redux/hooks';
import { googleAuthThunk, signinUser } from '../../redux/thunk/authThunk';
import { signupApi } from '../../api/apiMethods';
import { ISignup, ISignupResponse, IUser, SignInRole, UserRole } from '../../types';
import { fetchMyRestaurant } from '../../redux/thunk/restaurantThunk';
import { fetchUserProfile } from '../../redux/thunk/profileThunk';
import ThemeToggle from '../../components/common/ThemeToggle';
import { addOtpTokenTimer } from '../../redux/slice/otpTokenSlice';
import { useThemeMode } from '../../context/themeContext';
import { PORTAL_META, PortalType } from '../../components/auth/authPortalMeta';

const inputBaseClass =
    'w-full h-10 px-3 rounded-lg border border-slate-300/90 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 dark:focus:border-slate-400 dark:focus:ring-slate-400/20 transition-colors';

const Auth: React.FC = () => {
    const [isLogin, setIsLogin] = useState<boolean>(true);
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const location = useLocation();
    const { isDark } = useThemeMode();

    const portal: PortalType = location.pathname.includes('branch')
        ? 'branch'
        : location.pathname.includes('super-admin')
          ? 'superAdmin'
          : 'customer';

    const isCustomerPage = portal === 'customer';
    const isSuperAdminPage = portal === 'superAdmin';
    const isBranchPage = portal === 'branch';

    const signinRole: SignInRole = isBranchPage
        ? 'branch'
        : isSuperAdminPage
          ? UserRole.SUPER_ADMIN
          : UserRole.USER;

    const [input, setInput] = useState<ISignup>({
        name: '',
        email: '',
        phone: '',
        password: '',
        role: UserRole.USER,
    });
    const [errors, setErrors] = useState<Partial<ISignup>>({});

    useEffect(() => {
        if (!isCustomerPage) {
            setIsLogin(true);
        }
        setErrors({});
        setShowPassword(false);
    }, [portal, isCustomerPage]);

    const changeEventHandler = (e: ChangeEvent<HTMLInputElement>): void => {
        const { name, value } = e.target;
        setInput((prev) => ({ ...prev, [name]: value }));
        if (errors[name as keyof ISignup]) {
            setErrors((prev) => ({ ...prev, [name]: undefined }));
        }
    };

    const handleModeSwitch = (loginMode: boolean): void => {
        setIsLogin(loginMode);
        setErrors({});
    };

    const redirectAfterAuth = (userRole?: UserRole): void => {
        if (checkRole(UserRole.SUPER_ADMIN, userRole) || checkRole(UserRole.ADMIN, userRole)) {
            navigate('/admin');
            return;
        }
        if (checkRole(UserRole.BRANCH_EXECUTIVE, userRole)) {
            navigate('/restaurant/orders');
            return;
        }
        if (checkRole(UserRole.BRANCH_ADMIN, userRole) || checkRole(UserRole.RESTAURANT, userRole)) {
            navigate('/restaurant');
            return;
        }
        navigate('/');
    };

    const handleSubmitForm = async (e: FormEvent): Promise<void> => {
        try {
            e.preventDefault();
            setErrors({});
            setIsLoading(true);

            if (isLogin) {
                const validation = validateWithSchema(signInSchema, {
                    email: input.email,
                    password: input.password,
                });
                if (!validation.success) {
                    setErrors(validation.errors as Partial<ISignup>);
                    return;
                }

                const response = await dispatch(
                    signinUser({
                        email: validation.data.email,
                        password: validation.data.password,
                        role: signinRole,
                    }),
                );
                if (response.meta.requestStatus === 'rejected') {
                    return;
                }

                const signedInUser = response.payload as IUser;
                const resolvedRole = signedInUser?.role;

                if (
                    checkRole(UserRole.BRANCH_ADMIN, resolvedRole) ||
                    checkRole(UserRole.BRANCH_EXECUTIVE, resolvedRole) ||
                    checkRole(UserRole.RESTAURANT, resolvedRole)
                ) {
                    await dispatch(fetchMyRestaurant());
                } else if (checkRole(UserRole.USER, resolvedRole)) {
                    await dispatch(fetchUserProfile());
                }

                redirectAfterAuth(resolvedRole);
            } else {
                const validation = validateWithSchema(signUpSchema, {
                    name: input.name,
                    email: input.email,
                    phone: input.phone,
                    password: input.password,
                });
                if (!validation.success) {
                    setErrors(validation.errors as Partial<ISignup>);
                    return;
                }

                const response = await signupApi({ ...validation.data, role: UserRole.USER });
                const { user, otpOrTokenExpiresAt } = response.data as ISignupResponse;
                dispatch(addOtpTokenTimer(otpOrTokenExpiresAt));
                if (response.data) {
                    hotToastMessage(response.message, 'success');
                    navigate('/signup/otp', {
                        state: {
                            userId: user._id,
                            role: user.role,
                        },
                    });
                }
            }
        } catch (error: unknown) {
            hotToastMessage((error as Error).message, 'error');
        } finally {
            setIsLoading(false);
        }
    };

    const handleGoogleSuccess = async (googleResponse: CredentialResponse): Promise<void> => {
        const { credential } = googleResponse;
        const response = await dispatch(googleAuthThunk({ credential: credential!, role: UserRole.USER }));
        if (response.meta.requestStatus !== 'rejected') {
            await dispatch(fetchUserProfile());
            navigate('/');
        } else {
            hotToastMessage(response.payload as string, 'error');
        }
    };

    const handleGoogleError = (): void => {
        hotToastMessage('Google sign-in failed', 'error');
    };

    const meta = PORTAL_META[portal];

    return (
        <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#f4f1ea] dark:bg-[#070b14] flex items-center justify-center p-3 sm:p-5">
            <div className="w-full max-w-5xl lg:h-[min(620px,calc(100vh-2.5rem))] bg-white rounded-2xl border border-slate-200/90 shadow-[0_24px_64px_-20px_rgba(15,23,42,0.18)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
                {/* Left Form Panel */}
                <div className="lg:col-span-6 flex flex-col justify-between px-6 sm:px-9 py-5 sm:py-6 bg-white relative lg:overflow-y-auto">
                    <div className={`absolute inset-x-0 top-0 h-1 ${meta.topStripClass}`} />

                    {/* Compact Brand Header */}
                    <header className="flex items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-3">
                            <Link
                                to="/"
                                className="inline-flex items-center gap-2 text-slate-900 hover:opacity-85 transition-opacity"
                            >
                                <span
                                    className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-extrabold ${meta.markBgClass}`}
                                >
                                    R
                                </span>
                                <span className="text-base font-bold tracking-tight">Restro</span>
                            </Link>
                            <Link
                                to="/"
                                className="hidden sm:inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 transition-colors"
                            >
                                <ArrowBackOutlinedIcon sx={{ fontSize: 13 }} />
                                Home
                            </Link>
                        </div>

                        <ThemeToggle />
                    </header>

                    {/* Centered Compact Form */}
                    <main className="w-full max-w-[390px] mx-auto my-auto py-4">
                        <div className="mb-4">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                                {meta.eyebrow}
                            </span>
                            <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                                {isLogin ? meta.loginTitle : meta.signupTitle}
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-1">
                                {isLogin ? meta.loginSubtitle : meta.signupSubtitle}
                            </p>
                        </div>

                        {isCustomerPage && (
                            <div
                                role="tablist"
                                aria-label="Authentication mode"
                                className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/80 mb-4"
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={isLogin}
                                    onClick={() => handleModeSwitch(true)}
                                    className={`py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                                        isLogin
                                            ? 'bg-white text-slate-900 shadow-sm'
                                            : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    Sign in
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={!isLogin}
                                    onClick={() => handleModeSwitch(false)}
                                    className={`py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                                        !isLogin
                                            ? 'bg-white text-slate-900 shadow-sm'
                                            : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    Create account
                                </button>
                            </div>
                        )}

                        <form noValidate onSubmit={handleSubmitForm} className="space-y-3">
                            {!isLogin && isCustomerPage && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label
                                            htmlFor="auth-name"
                                            className="block text-xs font-medium text-slate-700 mb-1"
                                        >
                                            Full name
                                        </label>
                                        <input
                                            id="auth-name"
                                            type="text"
                                            name="name"
                                            value={input.name}
                                            onChange={changeEventHandler}
                                            placeholder="Abin Varghese"
                                            autoComplete="name"
                                            className={inputBaseClass}
                                        />
                                        {errors.name && (
                                            <p className="mt-1 text-[11px] text-rose-600">{errors.name}</p>
                                        )}
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="auth-phone"
                                            className="block text-xs font-medium text-slate-700 mb-1"
                                        >
                                            Mobile number
                                        </label>
                                        <input
                                            id="auth-phone"
                                            type="tel"
                                            name="phone"
                                            value={input.phone}
                                            onChange={changeEventHandler}
                                            placeholder="9876543210"
                                            autoComplete="tel"
                                            className={inputBaseClass}
                                        />
                                        {errors.phone && (
                                            <p className="mt-1 text-[11px] text-rose-600">{errors.phone}</p>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div>
                                <label
                                    htmlFor="auth-email"
                                    className="block text-xs font-medium text-slate-700 mb-1"
                                >
                                    Email address
                                </label>
                                <input
                                    id="auth-email"
                                    type="email"
                                    name="email"
                                    value={input.email}
                                    onChange={changeEventHandler}
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    className={inputBaseClass}
                                />
                                {errors.email && (
                                    <p className="mt-1 text-[11px] text-rose-600">{errors.email}</p>
                                )}
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label
                                        htmlFor="auth-password"
                                        className="block text-xs font-medium text-slate-700"
                                    >
                                        Password
                                    </label>
                                    {isCustomerPage && isLogin && (
                                        <Link
                                            to="/forgot-password/email"
                                            className="text-[11px] font-medium text-slate-500 hover:text-slate-900 transition-colors"
                                        >
                                            Forgot password?
                                        </Link>
                                    )}
                                </div>

                                <div className="relative">
                                    <input
                                        id="auth-password"
                                        type={showPassword ? 'text' : 'password'}
                                        name="password"
                                        value={input.password}
                                        onChange={changeEventHandler}
                                        placeholder={isLogin ? 'Enter your password' : 'Create a password'}
                                        autoComplete={isLogin ? 'current-password' : 'new-password'}
                                        className={`${inputBaseClass} pr-10`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                                    >
                                        {showPassword ? (
                                            <VisibilityOffOutlinedIcon sx={{ fontSize: 17 }} />
                                        ) : (
                                            <VisibilityOutlinedIcon sx={{ fontSize: 17 }} />
                                        )}
                                    </button>
                                </div>
                                {errors.password && (
                                    <p className="mt-1 text-[11px] text-rose-600">{errors.password}</p>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={isLoading}
                                className={`w-full h-10 mt-1 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer shadow-sm ${meta.submitBtnClass}`}
                            >
                                {isLoading && <CircularProgress size={15} color="inherit" />}
                                <span>
                                    {isLoading
                                        ? isLogin
                                            ? 'Signing in...'
                                            : 'Creating account...'
                                        : isLogin
                                          ? 'Sign in'
                                          : 'Create account'}
                                </span>
                            </button>
                        </form>

                        {isCustomerPage && (
                            <>
                                <div className="relative my-3.5">
                                    <div className="absolute inset-0 flex items-center">
                                        <div className="w-full border-t border-slate-200" />
                                    </div>
                                    <div className="relative flex justify-center text-[11px]">
                                        <span className="px-2.5 bg-white text-slate-400 uppercase tracking-wider">
                                            or
                                        </span>
                                    </div>
                                </div>

                                <div className="flex justify-center">
                                    <GoogleLogin
                                        onSuccess={handleGoogleSuccess}
                                        onError={handleGoogleError}
                                        theme={isDark ? 'filled_black' : 'outline'}
                                        size="medium"
                                        width="340"
                                    />
                                </div>
                            </>
                        )}
                    </main>

                    {/* Compact Portal Switcher Footer */}
                    <footer className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                to="/auth"
                                className={`font-medium transition-colors ${
                                    isCustomerPage ? 'text-slate-900 font-semibold' : 'hover:text-slate-900'
                                }`}
                            >
                                Customer
                            </Link>
                            <span className="text-slate-300">&middot;</span>
                            <Link
                                to="/auth/branch"
                                className={`font-medium transition-colors ${
                                    isBranchPage ? 'text-slate-900 font-semibold' : 'hover:text-slate-900'
                                }`}
                            >
                                Branch Portal
                            </Link>
                            <span className="text-slate-300">&middot;</span>
                            <Link
                                to="/auth/super-admin"
                                className={`font-medium transition-colors ${
                                    isSuperAdminPage ? 'text-slate-900 font-semibold' : 'hover:text-slate-900'
                                }`}
                            >
                                Super Admin
                            </Link>
                        </div>
                        <span className="text-[11px]">&copy; {new Date().getFullYear()} Restro</span>
                    </footer>
                </div>

                {/* Right Editorial Visual Panel */}
                <aside className="hidden lg:block lg:col-span-6 relative bg-slate-950 overflow-hidden">
                    <img
                        src={meta.image}
                        alt={`${portal} portal showcase`}
                        className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-slate-950/15" />

                    <div className="absolute inset-0 p-8 flex flex-col justify-between">
                        <div className="flex justify-end">
                            <span className="px-3 py-1 rounded-full bg-black/45 backdrop-blur-sm border border-white/15 text-[11px] font-medium tracking-wider uppercase text-slate-200">
                                {meta.panelKicker}
                            </span>
                        </div>

                        <div className="max-w-sm">
                            <h2 className="text-2xl font-bold tracking-tight text-white leading-snug">
                                {meta.panelHeading}
                            </h2>
                            <p className="mt-2 text-sm text-slate-200/90 leading-relaxed">
                                {meta.panelCaption}
                            </p>
                        </div>
                    </div>
                </aside>
            </div>
        </div>
    );
};

export default Auth;
