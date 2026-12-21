import { randomUUID } from 'crypto';
import { Request } from 'express';
import { ICompanyUserDocument } from '../database/models';
import { CompanyUserRepository } from '../database/repositories';
import { HTTP_STATUS_CODE } from '../constants';
import { BadRequestError, ForbiddenError, NotAuthorizedError, NotFoundError } from '../errors';
import { CompanyRole, IImpersonationContext, IJwtPayload, ISigninData, UserRole } from '../types';
import { createJwtAccessToken, createJwtRefreshToken } from '../utils';
import type { EventLogService } from '../services/event-log.service';
import type { SessionService } from '../services/session.service';

export const executeCompanyImpersonation = async (params: {
    actor: IJwtPayload;
    targetUserId: string;
    companyUserRepository: CompanyUserRepository;
    sessionService: SessionService;
}): Promise<ISigninData> => {
    const { actor, targetUserId, companyUserRepository, sessionService } = params;
    if (actor.role !== UserRole.SUPER_ADMIN || actor.impersonatedBy) {
        throw new ForbiddenError('Only an active Super Admin can impersonate a company user');
    }
    if (!actor.sessionId) {
        throw new NotAuthorizedError('Session has expired or been logged out. Please sign in again.');
    }
    if (actor.userId === targetUserId) {
        throw new BadRequestError('Cannot impersonate your own account');
    }

    const [actorAccount, targetUser] = await Promise.all([
        companyUserRepository.findById(actor.userId),
        companyUserRepository.findById(targetUserId),
    ]);
    if (!targetUser) throw new NotFoundError('Company user not found');
    if (targetUser.role === UserRole.SUPER_ADMIN) {
        throw new ForbiddenError('Cannot impersonate a superAdmin account');
    }
    if (!targetUser.isVerified) {
        throw new ForbiddenError('Cannot impersonate an unverified company user');
    }
    if (targetUser.isBlocked) {
        throw new ForbiddenError('Cannot impersonate a blocked company user');
    }

    const impersonatedBy: IImpersonationContext = {
        userId: actor.userId,
        role: UserRole.SUPER_ADMIN,
        sessionId: actor.sessionId,
        userName: actorAccount?.name || actor.userName,
        userEmail: actorAccount?.email || actor.userEmail,
    };
    const payload: IJwtPayload = {
        userId: targetUser._id.toString(),
        role: targetUser.role,
        userType: 'company',
        impersonatedBy,
    };

    const { refreshToken } = await sessionService.issueSessionRefreshTokenUpdate(actor.sessionId, (sid) =>
        createJwtRefreshToken({ ...payload, sessionId: sid, jti: randomUUID() }),
    );
    const jwtAccessToken = createJwtAccessToken({ ...payload, sessionId: actor.sessionId });

    return {
        user: {
            _id: targetUser._id.toString(),
            name: targetUser.name,
            email: targetUser.email,
            ...(targetUser.phone !== undefined ? { phone: targetUser.phone } : {}),
            role: targetUser.role,
            ...(targetUser.roleId ? { roleId: targetUser.roleId.toString() } : {}),
            ...(targetUser.branchId ? { branchId: targetUser.branchId.toString() } : {}),
            ...(targetUser.createdBy ? { createdBy: targetUser.createdBy.toString() } : {}),
            isBlocked: targetUser.isBlocked,
            isVerified: targetUser.isVerified,
            impersonatedBy: {
                userId: impersonatedBy.userId,
                name: impersonatedBy.userName || 'Super Admin',
                email: impersonatedBy.userEmail || '',
                role: impersonatedBy.role,
            },
        },
        jwtAccessToken,
        jwtRefreshToken: refreshToken,
    };
};

export const executeStopImpersonation = async (params: {
    actor: IJwtPayload;
    companyUserRepository: CompanyUserRepository;
    sessionService: SessionService;
}): Promise<
    ISigninData & {
        impersonatedTarget: {
            userId: string;
            name: string;
            email: string;
            role: CompanyRole;
            branchId?: string;
        };
    }
> => {
    const { actor, companyUserRepository, sessionService } = params;
    const impersonatedBy = actor.impersonatedBy;
    if (!impersonatedBy?.userId || !impersonatedBy?.sessionId) {
        throw new BadRequestError('You are not currently impersonating any user');
    }

    const [superAdmin, targetAccount] = await Promise.all([
        companyUserRepository.findById(impersonatedBy.userId),
        companyUserRepository.findById(actor.userId),
    ]);
    if (
        !superAdmin ||
        !superAdmin.isVerified ||
        superAdmin.isBlocked ||
        superAdmin.role !== UserRole.SUPER_ADMIN
    ) {
        throw new ForbiddenError('Original superAdmin account is no longer eligible');
    }

    const basePayload: IJwtPayload = {
        userId: superAdmin._id.toString(),
        role: superAdmin.role,
        userType: 'company',
    };
    const { refreshToken } = await sessionService.issueSessionRefreshTokenUpdate(
        impersonatedBy.sessionId,
        (sid) => createJwtRefreshToken({ ...basePayload, sessionId: sid, jti: randomUUID() }),
    );
    const jwtAccessToken = createJwtAccessToken({
        ...basePayload,
        sessionId: impersonatedBy.sessionId,
    });

    return {
        user: superAdmin as ICompanyUserDocument,
        jwtAccessToken,
        jwtRefreshToken: refreshToken,
        impersonatedTarget: {
            userId: actor.userId,
            name: targetAccount?.name || actor.userName || 'Company User',
            email: targetAccount?.email || actor.userEmail || '',
            role: (targetAccount?.role || actor.role) as CompanyRole,
            branchId: targetAccount?.branchId ? targetAccount.branchId.toString() : actor.branchId,
        },
    };
};

export const recordImpersonationAuditEvent = (params: {
    eventLogService: EventLogService;
    req: Request;
    actor: { userId: string; userName: string; userEmail?: string; userRole: CompanyRole; branchId?: string };
    actionType: 'COMPANY_IMPERSONATION_STARTED' | 'COMPANY_IMPERSONATION_ENDED';
    targetId: string;
    description: string;
    metadata: Record<string, unknown>;
    defaultPath: string;
}): void => {
    void params.eventLogService.recordCompanyEvent({
        userId: params.actor.userId,
        userName: params.actor.userName,
        userEmail: params.actor.userEmail,
        userRole: params.actor.userRole,
        branchId: params.actor.branchId,
        actionType: params.actionType,
        resource: 'impersonation',
        targetId: params.targetId,
        method: params.req.method,
        path: params.req.originalUrl || params.defaultPath,
        statusCode: HTTP_STATUS_CODE.OK,
        outcome: 'success',
        description: params.description,
        metadata: params.metadata,
        ipAddress: params.req.ip,
        userAgent: params.req.get('user-agent'),
    });
};

export const recordImpersonationLifecycleAudit = (params: {
    eventLogService: EventLogService;
    req: Request;
    actor: { userId: string; userName: string; userEmail?: string; userRole: CompanyRole; branchId?: string };
    target: { userId: string; name: string; email?: string; role: CompanyRole };
    type: 'started' | 'ended';
}): void => {
    const isStart = params.type === 'started';
    recordImpersonationAuditEvent({
        eventLogService: params.eventLogService,
        req: params.req,
        actor: params.actor,
        actionType: isStart ? 'COMPANY_IMPERSONATION_STARTED' : 'COMPANY_IMPERSONATION_ENDED',
        targetId: params.target.userId,
        description: isStart
            ? `Super Admin started impersonating ${params.target.name} (${params.target.role})`
            : `Super Admin switched back from impersonating ${params.target.name} (${params.target.role})`,
        metadata: isStart
            ? {
                  targetUserId: params.target.userId,
                  targetName: params.target.name,
                  targetEmail: params.target.email,
                  targetRole: params.target.role,
              }
            : {
                  impersonatedUserId: params.target.userId,
                  impersonatedUserName: params.target.name,
                  impersonatedUserEmail: params.target.email,
                  impersonatedUserRole: params.target.role,
              },
        defaultPath: isStart
            ? `/api/v1/auth/admin/impersonate/${params.target.userId}`
            : '/api/v1/auth/impersonation/stop',
    });
};
