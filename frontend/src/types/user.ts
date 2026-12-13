import { IOtpResponse } from './otp';
import { UserRole } from './roles';

export interface IUser {
    _id: string;
    name: string;
    email: string;
    phone: string;
    role: UserRole;
    isBlocked: boolean;
    isVerified: boolean;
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
