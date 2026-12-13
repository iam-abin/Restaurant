import { AuthSubjectType, UserRole } from './roles';

export interface IJwtPayload {
    userId: string;
    role: UserRole;
    userType?: AuthSubjectType;
    userName?: string;
    userEmail?: string;
    branchId?: string;
}

// Enum for token types
export enum TokenType {
    JwtAccessToken = 'jwtAccessToken',
    JwtRefreshToken = 'jwtRefreshToken',
}

// Type for Tokens
export type Tokens = {
    [TokenType.JwtAccessToken]: string;
    [TokenType.JwtRefreshToken]: string;
};
