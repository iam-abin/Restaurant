import { FilterQuery } from 'mongoose';
import { EventLogModel, IEventLogDocument } from '../models';
import {
    ICompanyEventLog,
    ICreateEventLogDto,
    IEventLogsPaginatedResult,
    IEventLogsQuery,
} from '../../types';
import { getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../../utils';

export class EventLogRepository {
    public ensureCollection = async (): Promise<void> => {
        await EventLogModel.createCollection().catch(() => undefined);
    };

    public createEventLog = async (data: ICreateEventLogDto): Promise<IEventLogDocument> => {
        return EventLogModel.create(data);
    };

    public findEventLogs = async (query: IEventLogsQuery): Promise<IEventLogsPaginatedResult> => {
        const { page, limit, search, userId, userRole, actionType, resource, outcome } = query;
        const filter: FilterQuery<IEventLogDocument> = {};

        if (userId) filter.userId = userId;
        if (userRole) filter.userRole = userRole;
        if (actionType) filter.actionType = actionType;
        if (resource) filter.resource = resource;
        if (outcome) filter.outcome = outcome;

        if (search?.trim()) {
            const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            filter.$or = [
                { userName: regex },
                { userEmail: regex },
                { actionType: regex },
                { resource: regex },
                { description: regex },
                { path: regex },
            ];
        }

        const skip = getPaginationSkipValue(page, limit);

        const [rawDocs, totalCount, successCount, failureCount] = await Promise.all([
            EventLogModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            EventLogModel.countDocuments(filter),
            EventLogModel.countDocuments({ ...filter, outcome: 'success' }),
            EventLogModel.countDocuments({ ...filter, outcome: 'failure' }),
        ]);

        const eventLogs: ICompanyEventLog[] = rawDocs.map((doc) => ({
            _id: doc._id.toString(),
            userId: doc.userId.toString(),
            userName: doc.userName,
            userEmail: doc.userEmail,
            userRole: doc.userRole,
            ...(doc.branchId ? { branchId: doc.branchId.toString() } : {}),
            actionType: doc.actionType,
            resource: doc.resource,
            ...(doc.targetId ? { targetId: doc.targetId } : {}),
            method: doc.method,
            path: doc.path,
            statusCode: doc.statusCode,
            outcome: doc.outcome,
            description: doc.description,
            ...(doc.metadata ? { metadata: doc.metadata } : {}),
            ...(doc.ipAddress ? { ipAddress: doc.ipAddress } : {}),
            ...(doc.userAgent ? { userAgent: doc.userAgent } : {}),
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt,
        }));

        return {
            eventLogs,
            totalCount,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, limit),
            page,
            limit,
            summary: {
                totalEvents: totalCount,
                successCount,
                failureCount,
            },
        };
    };
}
