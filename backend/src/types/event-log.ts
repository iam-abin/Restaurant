import { CompanyRole } from './roles';

export type EventLogOutcome = 'success' | 'failure';

export interface ICompanyEventLog {
    _id: string;
    userId: string;
    userName: string;
    userEmail?: string;
    userRole: CompanyRole;
    branchId?: string;
    actionType: string;
    resource: string;
    targetId?: string;
    method: string;
    path: string;
    statusCode: number;
    outcome: EventLogOutcome;
    description: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
    createdAt?: Date;
    updatedAt?: Date;
}

export interface ICreateEventLogDto {
    userId: string;
    userName: string;
    userEmail?: string;
    userRole: CompanyRole;
    branchId?: string;
    actionType: string;
    resource: string;
    targetId?: string;
    method: string;
    path: string;
    statusCode: number;
    outcome: EventLogOutcome;
    description: string;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
}

export interface IEventLogsQuery {
    page: number;
    limit: number;
    search?: string;
    userId?: string;
    userRole?: string;
    actionType?: string;
    resource?: string;
    outcome?: EventLogOutcome;
}

export interface IEventLogsPaginatedResult {
    eventLogs: ICompanyEventLog[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
    summary: {
        totalEvents: number;
        successCount: number;
        failureCount: number;
    };
}
