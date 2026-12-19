import { IOtpResponse } from './otp';
import { UserRole } from './roles';

export interface IImpersonationSummary {
    userId: string;
    name: string;
    email: string;
    role: UserRole;
}

export interface IUser {
    _id: string;
    name: string;
    email: string;
    phone: string;
    role: UserRole;
    branchId?: string;
    isBlocked: boolean;
    isVerified: boolean;
    impersonatedBy?: IImpersonationSummary;
}

export interface ISignup extends Omit<IUser, '_id' | 'isBlocked' | 'isVerified'> {
    password: string;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ISignupResponse extends IOtpResponse {}

export type SignInRole = UserRole | 'branch';

export interface ISignin {
    email: string;
    password: string;
    role: SignInRole;
}

export interface IGoogleAuth extends Pick<IUser, 'role'> {
    credential: string;
}

export interface IUserSession {
    sessionId: string;
    deviceId: string;
    deviceName: string;
    ipAddress?: string;
    lastActiveAt: string;
    createdAt: string;
    expiresAt: string;
    isCurrent: boolean;
}

export interface IAdminSessionTargetUser {
    _id: string;
    name: string;
    email?: string;
    role?: string;
}

export interface ISessionsResponse {
    sessions: IUserSession[];
    maxDevices: number;
    currentSessionId?: string;
    targetUser?: IAdminSessionTargetUser;
}
