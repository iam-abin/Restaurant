import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Divider, Input, Typography } from '@mui/material';
import { Email, LocalPhone, Lock, Person } from '@mui/icons-material';
import { CredentialResponse, GoogleLogin } from '@react-oauth/google';

import { checkRole, hotToastMessage } from '../../utils';
import { signInSchema, signUpSchema, validateWithSchema } from '../../schema';
import { useAppDispatch } from '../../redux/hooks';
import { googleAuthThunk, signinUser } from '../../redux/thunk/authThunk';
import { signupApi } from '../../api/apiMethods';
import LoaderCircle from '../../components/Loader/LoaderCircle';
import { ISignup, ISignupResponse, IUser, SignInRole, UserRole } from '../../types';
import { fetchMyRestaurant } from '../../redux/thunk/restaurantThunk';
import { fetchUserProfile } from '../../redux/thunk/profileThunk';
import AuthRestaurantImage from '../../assets/auth/auth-restaurant.png';
import AuthUserImage from '../../assets/auth/auth-user.png';
import AuthAdminImage from '../../assets/auth/auth-admin.png';
import CustomButton from '../../components/Button/CustomButton';
import ThemeToggle from '../../components/common/ThemeToggle';
import { addOtpTokenTimer } from '../../redux/slice/otpTokenSlice';

type PortalType = 'customer' | 'superAdmin' | 'branch';

const PORTAL_META: Record<
    PortalType,
    {
        badge: string;
        badgeClass: string;
        title: string;
        subtitle: string;
        bgClass: string;
    }
> = {
    customer: {
        badge: 'Customer Portal',
        badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
        title: 'Customer',
        subtitle: 'Sign in to browse branches, order food, and track deliveries',
        bgClass: 'bg-gray-300',
    },
    superAdmin: {
        badge: 'Restro Enterprise Console',
        badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        title: 'Super Admin Login',
        subtitle: 'Platform-wide analytics, branches, customers, and RBAC administration',
        bgClass: 'bg-slate-950',
    },
    branch: {
        badge: 'Branch Operations Portal',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        title: 'Branch Portal Login',
        subtitle: 'Sign in with your Branch Admin or Branch Executive credentials',
        bgClass: 'bg-slate-900',
    },
};

const Auth: React.FC = () => {
    const [isLogin, setIsLogin] = useState<boolean>(true);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const location = useLocation();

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

    // Force login mode when navigating onto non-customer portals
    useEffect(() => {
        if (!isCustomerPage) {
            setIsLogin(true);
        }
        setErrors({});
    }, [portal, isCustomerPage]);

    const changeEventHandler = (e: ChangeEvent<HTMLInputElement>): void => {
        const { name, value } = e.target;
        setInput({ ...input, [name]: value });
        if (errors[name as keyof ISignup]) {
            setErrors((prev) => ({ ...prev, [name]: undefined }));
        }
    };

    const handlePageSwitch = (): void => {
        setIsLogin((state) => !state);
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

    const handleSuccess = async (googleResponse: CredentialResponse): Promise<void> => {
        const { credential } = googleResponse;
        const response = await dispatch(googleAuthThunk({ credential: credential!, role: UserRole.USER }));
        if (response.meta.requestStatus !== 'rejected') {
            await dispatch(fetchUserProfile());
            navigate('/');
        } else {
            hotToastMessage(response.payload as string, 'error');
        }
    };

    const handleError = (): void => {
        hotToastMessage('Login failed', 'error');
    };

    const meta = PORTAL_META[portal];

    return (
        <div className={`${meta.bgClass} min-h-screen flex justify-center items-center relative`}>
            <div className="fixed top-4 right-4 z-20">
                <ThemeToggle />
            </div>
            {/* Left side */}
            <div className="md:w-1/2 flex min-h-screen py-8 justify-center items-center w-full">
                <form
                    noValidate
                    onSubmit={handleSubmitForm}
                    className={`${
                        !isCustomerPage
                            ? 'bg-white shadow-2xl border border-slate-200 rounded-2xl'
                            : 'bg-slate-200 border border-slate-300 rounded-xl shadow-md'
                    } items-center justify-center w-11/12 md:w-8/12 gap-5 p-8`}
                >
                    <div className="w-full flex flex-col gap-4 mb-8">
                        <div className="mb-2 flex flex-col items-center gap-2 text-center">
                            <span
                                className={`px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider border ${meta.badgeClass}`}
                            >
                                {meta.badge}
                            </span>
                            <h1 className="font-bold text-2xl text-slate-900">
                                {isCustomerPage ? `Customer ${isLogin ? 'Login' : 'Signup'}` : meta.title}
                            </h1>
                            <p className="text-xs text-slate-500 max-w-sm">{meta.subtitle}</p>
                        </div>

                        {!isLogin && isCustomerPage && (
                            <div className="items-center relative">
                                <Person className="mr-2 absolute inset-y-2 pointer-events-none" />
                                <Input
                                    className="w-full p-1 pl-8"
                                    type="text"
                                    name="name"
                                    value={input.name}
                                    onChange={changeEventHandler}
                                    placeholder="Enter your name"
                                    autoComplete="name"
                                />
                                {errors.name && (
                                    <Typography className="text-sm text-red-500">{errors.name}</Typography>
                                )}
                            </div>
                        )}

                        <div className="items-center relative">
                            <Email className="mr-2 absolute inset-y-2 pointer-events-none" />
                            <Input
                                className="w-full p-1 pl-8"
                                type="text"
                                name="email"
                                value={input.email}
                                onChange={changeEventHandler}
                                placeholder="Enter your email"
                                autoComplete="email"
                            />
                            {errors.email && (
                                <Typography className="text-sm text-red-500">{errors.email}</Typography>
                            )}
                        </div>

                        {!isLogin && isCustomerPage && (
                            <div className="items-center relative">
                                <LocalPhone className="mr-2 absolute inset-y-2 pointer-events-none" />
                                <Input
                                    className="w-full p-1 pl-8"
                                    type="text"
                                    name="phone"
                                    value={input.phone}
                                    onChange={changeEventHandler}
                                    placeholder="Enter your phone"
                                    autoComplete="phone"
                                />
                                {errors.phone && (
                                    <Typography className="text-sm text-red-500">{errors.phone}</Typography>
                                )}
                            </div>
                        )}

                        <div className="items-center relative">
                            <Lock className="mr-2 absolute inset-y-2 pointer-events-none" />
                            <Input
                                className="p-1 pl-8 bg-none w-full"
                                type="password"
                                name="password"
                                value={input.password}
                                onChange={changeEventHandler}
                                placeholder="Enter your password"
                                autoComplete="password"
                            />
                            {errors.password && (
                                <Typography className="text-sm text-red-500">{errors.password}</Typography>
                            )}
                        </div>
                    </div>

                    <CustomButton type="submit" className="w-full" disabled={isLoading}>
                        {isLoading ? (
                            <span className="flex items-center gap-4">
                                Please wait <LoaderCircle />
                            </span>
                        ) : isLogin ? (
                            'Login'
                        ) : (
                            'Signup'
                        )}
                    </CustomButton>

                    {isCustomerPage && (
                        <>
                            <div className="flex justify-end mt-2">
                                <Link className="text-sm hover:text-blue-700" to="/forgot-password/email">
                                    Forgot Password
                                </Link>
                            </div>
                            <div className="flex justify-center items-center p-3">
                                <GoogleLogin onSuccess={handleSuccess} onError={handleError} />
                            </div>
                            <div className="mt-3">
                                <Divider className="mt-4" />
                                <Typography variant="caption" component="div" className="text-sm flex mt-3">
                                    {isLogin ? (
                                        <>
                                            Don&apos;t have an account?{' '}
                                            <button
                                                type="button"
                                                onClick={handlePageSwitch}
                                                className="ml-1 text-blue-700 hover:text-blue-500 cursor-pointer font-medium"
                                            >
                                                signup
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            Already have an account?{' '}
                                            <button
                                                type="button"
                                                onClick={handlePageSwitch}
                                                className="ml-1 text-blue-700 hover:text-blue-500 cursor-pointer font-medium"
                                            >
                                                signin
                                            </button>
                                        </>
                                    )}
                                </Typography>
                            </div>
                        </>
                    )}

                    {/* Cross-portal navigation footer */}
                    <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-500">
                        {!isCustomerPage && (
                            <Link to="/auth" className="hover:text-indigo-600 font-medium">
                                Customer Portal
                            </Link>
                        )}
                        {!isBranchPage && (
                            <Link to="/auth/branch" className="hover:text-indigo-600 font-medium">
                                Branch Login
                            </Link>
                        )}
                        {!isSuperAdminPage && (
                            <Link to="/auth/super-admin" className="hover:text-indigo-600 font-medium">
                                Super Admin
                            </Link>
                        )}
                    </div>
                </form>
            </div>

            {/* Right side image */}
            <div className="md:w-1/2 hidden md:block">
                <img
                    src={
                        isBranchPage ? AuthRestaurantImage : isSuperAdminPage ? AuthAdminImage : AuthUserImage
                    }
                    alt={`${portal} portal illustration`}
                    className="w-full h-screen object-cover"
                />
            </div>
        </div>
    );
};

export default Auth;
