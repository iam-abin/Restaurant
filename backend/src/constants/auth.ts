import { appConfig } from '../config/app-config';
import { UserRole } from '../types';

export const DEVICE_COOKIE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
export const REFRESH_TOKEN_COOKIE_PATH = `${appConfig.API_PREFIX}/auth/refresh`;

export const ADMIN_ROLES = new Set<UserRole>([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.BRANCH_ADMIN]);
export const SIGNIN_ROLES = ['branch', ...Object.values(UserRole)] as const;
export const SIGNUP_ROLES = [UserRole.USER] as const;
export const STAFF_ROLES = ['branchAdmin', 'branchExecutive'] as const;
