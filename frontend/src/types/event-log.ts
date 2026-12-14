export type EventLogOutcome = 'success' | 'failure';

export interface IEventLogItem {
    _id: string;
    userId: string;
    userName: string;
    userEmail?: string;
    userRole: string;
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
    createdAt: string;
}

export interface IEventLogsResponse {
    eventLogs: IEventLogItem[];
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
