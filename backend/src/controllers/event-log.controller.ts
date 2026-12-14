import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { DEFAULT_LIMIT_VALUE, DEFAULT_PAGE_VALUE, HTTP_STATUS_CODE } from '../constants';
import { EventLogService } from '../services';
import { EventLogOutcome } from '../types';
import { createSuccessResponse } from '../utils';

@autoInjectable()
export class EventLogController {
    constructor(private readonly eventLogService: EventLogService) {}

    public getEventLogs = async (req: Request, res: Response): Promise<void> => {
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Math.min(Number(req.query.limit) || DEFAULT_LIMIT_VALUE, 100);
        const search = req.query.search ? String(req.query.search).trim() : undefined;
        const userId = req.query.userId ? String(req.query.userId).trim() : undefined;
        const userRole = req.query.userRole ? String(req.query.userRole).trim() : undefined;
        const actionType = req.query.actionType ? String(req.query.actionType).trim() : undefined;
        const resource = req.query.resource ? String(req.query.resource).trim() : undefined;
        const outcome = req.query.outcome ? (String(req.query.outcome).trim() as EventLogOutcome) : undefined;

        const result = await this.eventLogService.getEventLogs({
            page,
            limit,
            search,
            userId,
            userRole,
            actionType,
            resource,
            outcome,
        });

        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Event logs retrieved successfully', result),
        );
    };
}
