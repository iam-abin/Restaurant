import { autoInjectable } from 'tsyringe';
import { EventLogRepository } from '../database/repositories';
import {
    CompanyRole,
    EventLogOutcome,
    ICreateEventLogDto,
    IEventLogsPaginatedResult,
    IEventLogsQuery,
    IImpersonationContext,
} from '../types';
import { winstonLogError } from '../utils';
import { resolveCompanyActionDetails, sanitizeEventMetadata } from '../helpers/event-log.helper';

export { resolveCompanyActionDetails, sanitizeEventMetadata };

@autoInjectable()
export class EventLogService {
    constructor(private readonly eventLogRepository: EventLogRepository) {}

    public recordCompanyEvent = async (payload: ICreateEventLogDto): Promise<void> => {
        try {
            await this.eventLogRepository.createEventLog(payload);
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)), 'EventLogService');
        }
    };

    public recordHttpAction = async (params: {
        userId: string;
        userName: string;
        userEmail?: string;
        userRole: CompanyRole;
        branchId?: string;
        method: string;
        path: string;
        statusCode: number;
        outcome: EventLogOutcome;
        body?: unknown;
        routeParams?: unknown;
        query?: unknown;
        responseBody?: unknown;
        ipAddress?: string;
        userAgent?: string;
        impersonatedBy?: IImpersonationContext;
    }): Promise<void> => {
        const details = resolveCompanyActionDetails(
            params.method,
            params.path,
            params.body,
            params.responseBody,
        );
        const targetFromBody =
            params.body && typeof params.body === 'object'
                ? ((params.body as Record<string, unknown>).orderId as string | undefined) ||
                  ((params.body as Record<string, unknown>).userId as string | undefined)
                : undefined;

        const baseMetadata = sanitizeEventMetadata(params.body, params.routeParams, params.query);
        const impersonationActor = params.impersonatedBy
            ? {
                  userId: params.impersonatedBy.userId,
                  userName: params.impersonatedBy.userName,
                  userEmail: params.impersonatedBy.userEmail,
                  role: params.impersonatedBy.role,
              }
            : undefined;
        const metadata = impersonationActor
            ? { ...(baseMetadata ?? {}), impersonatedBy: impersonationActor }
            : baseMetadata;
        const actorLabel = impersonationActor?.userName || impersonationActor?.userEmail;
        const description = actorLabel ? `${details.label} [Impersonated by ${actorLabel}]` : details.label;

        await this.recordCompanyEvent({
            userId: params.userId,
            userName: params.userName,
            userEmail: params.userEmail,
            userRole: params.userRole,
            branchId: params.branchId,
            actionType: details.actionType,
            resource: details.resource,
            targetId: details.targetId || targetFromBody,
            method: params.method.toUpperCase(),
            path: params.path,
            statusCode: params.statusCode,
            outcome: params.outcome,
            description,
            metadata,
            ipAddress: params.ipAddress,
            userAgent: params.userAgent,
        });
    };

    public getEventLogs = async (query: IEventLogsQuery): Promise<IEventLogsPaginatedResult> => {
        return this.eventLogRepository.findEventLogs(query);
    };
}
