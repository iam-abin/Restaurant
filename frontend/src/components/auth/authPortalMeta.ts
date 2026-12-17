import AuthRestaurantImage from '../../assets/auth/auth-restaurant.png';
import AuthUserImage from '../../assets/auth/auth-user.png';
import AuthAdminImage from '../../assets/auth/auth-admin.png';

export type PortalType = 'customer' | 'superAdmin' | 'branch';

export interface IPortalMetaConfig {
    eyebrow: string;
    loginTitle: string;
    signupTitle: string;
    loginSubtitle: string;
    signupSubtitle: string;
    panelKicker: string;
    panelHeading: string;
    panelCaption: string;
    submitBtnClass: string;
    markBgClass: string;
    topStripClass: string;
    image: string;
}

export const PORTAL_META: Record<PortalType, IPortalMetaConfig> = {
    customer: {
        eyebrow: 'Customer Account',
        loginTitle: 'Welcome back',
        signupTitle: 'Create your account',
        loginSubtitle: 'Sign in to browse local branches and track your orders.',
        signupSubtitle: 'Set up your profile to verify your email and start ordering.',
        panelKicker: 'Restro Dining',
        panelHeading: 'Made to order, every service.',
        panelCaption: 'Consistent kitchen standards across every branch with real-time order updates.',
        submitBtnClass: 'bg-[#c2410c] hover:bg-[#9a3412] text-white',
        markBgClass: 'bg-[#c2410c] text-white',
        topStripClass: 'bg-[#c2410c]',
        image: AuthUserImage,
    },
    superAdmin: {
        eyebrow: 'Enterprise Console',
        loginTitle: 'Super Admin access',
        signupTitle: 'Super Admin access',
        loginSubtitle: 'Sign in to manage branches, catalog products, reports, and roles.',
        signupSubtitle: '',
        panelKicker: 'Platform Governance',
        panelHeading: 'Every outlet in one console.',
        panelCaption: 'Oversee revenue analytics, RBAC permissions, branch timings, and audit trails.',
        submitBtnClass:
            'bg-slate-900 hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white',
        markBgClass: 'bg-slate-900 dark:bg-indigo-600 text-white',
        topStripClass: 'bg-slate-900 dark:bg-indigo-500',
        image: AuthAdminImage,
    },
    branch: {
        eyebrow: 'Branch Portal',
        loginTitle: 'Branch team sign in',
        signupTitle: 'Branch team sign in',
        loginSubtitle: 'Use your Branch Admin or Executive credentials to open operations.',
        signupSubtitle: '',
        panelKicker: 'Kitchen & Counter',
        panelHeading: 'Built for live service.',
        panelCaption: 'Coordinate incoming orders, menu item availability, and executive staff shifts.',
        submitBtnClass: 'bg-emerald-700 hover:bg-emerald-800 text-white',
        markBgClass: 'bg-emerald-700 text-white',
        topStripClass: 'bg-emerald-600',
        image: AuthRestaurantImage,
    },
};
