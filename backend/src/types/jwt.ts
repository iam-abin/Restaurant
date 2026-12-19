import { AuthSubjectType, UserRole } from './roles';

export interface IImpersonationContext {
    userId: string;
    role: UserRole;
    sessionId: string;
    userName?: string;
    userEmail?: string;
}

export interface IJwtPayload {
    userId: string;
    role: UserRole;
    sessionId?: string;
    jti?: string;
    userType?: AuthSubjectType;
    userName?: string;
    userEmail?: string;
    branchId?: string;
    impersonatedBy?: IImpersonationContext;
}

// Enum for token types
export enum TokenType {
    JwtAccessToken = 'jwtAccessToken',
    JwtRefreshToken = 'jwtRefreshToken',
    DeviceId = 'restroDeviceId',
}

// Type for Tokens
export type Tokens = {
    [TokenType.JwtAccessToken]: string;
    [TokenType.JwtRefreshToken]: string;
};

export interface ISessionDeviceMeta {
    deviceId?: string;
    userAgent?: string;
    ipAddress?: string;
}

export interface ISessionSummary {
    sessionId: string;
    deviceId: string;
    deviceName: string;
    ipAddress?: string;
    lastActiveAt: Date;
    createdAt: Date;
    expiresAt: Date;
    isCurrent: boolean;
}
