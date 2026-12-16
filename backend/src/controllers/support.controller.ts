import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { DEFAULT_LIMIT_VALUE, DEFAULT_PAGE_VALUE, HTTP_STATUS_CODE } from '../constants';
import { BadRequestError } from '../errors';
import { EventLogService, SupportService } from '../services';
import {
    CompanyRole,
    ICreateContactUsDto,
    ICreateSupportTicketDto,
    IUpdateSupportStatusDto,
    SupportRequestStatus,
    SupportRequestType,
    UserRole,
} from '../types';
import { createSuccessResponse } from '../utils';

@autoInjectable()
export class SupportController {
    constructor(
        private readonly supportService: SupportService,
        private readonly eventLogService: EventLogService,
    ) {}

    public submitContactUs = async (req: Request, res: Response): Promise<void> => {
        if (req.currentUser?.role === UserRole.USER) {
            throw new BadRequestError('Logged-in customers should use Raise a Ticket instead of Contact Us.');
        }

        const created = await this.supportService.submitContactUs(req.body as ICreateContactUsDto);
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse('Your message has been submitted. Our team will reach out soon.', created),
        );
    };

    public raiseTicket = async (req: Request, res: Response): Promise<void> => {
        const ticket = await this.supportService.raiseCustomerTicket(
            req.currentUser.userId,
            req.body as ICreateSupportTicketDto,
        );
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse(`Support ticket ${ticket.ticketNumber} created successfully`, ticket),
        );
    };

    public getMyTickets = async (req: Request, res: Response): Promise<void> => {
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const status = req.query.status as SupportRequestStatus | undefined;

        const data = await this.supportService.listCustomerTickets({
            userId: req.currentUser.userId,
            page,
            limit,
            status,
        });

        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Support tickets fetched', data));
    };

    public getAdminSupportRequests = async (req: Request, res: Response): Promise<void> => {
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const type = req.query.type as SupportRequestType | undefined;
        const status = req.query.status as SupportRequestStatus | undefined;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;

        const data = await this.supportService.listAdminSupportRequests({
            page,
            limit,
            type,
            status,
            search,
        });

        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Contact inquiries and support tickets fetched', data),
        );
    };

    public updateAdminSupportStatus = async (req: Request, res: Response): Promise<void> => {
        const { id } = req.params;
        const dto = req.body as IUpdateSupportStatusDto;
        const updated = await this.supportService.updateSupportRequestStatus(id, req.currentUser.userId, dto);

        if (req.currentUser?.userId) {
            void this.eventLogService.recordCompanyEvent({
                userId: req.currentUser.userId,
                userName: req.currentUser.userName || req.currentUser.role,
                userEmail: req.currentUser.userEmail,
                userRole: req.currentUser.role as CompanyRole,
                branchId: req.currentUser.branchId,
                actionType: 'ADMIN_UPDATE_SUPPORT_REQUEST',
                resource: 'support',
                method: req.method,
                path: req.originalUrl || `/api/v1/support/admin/${id}`,
                statusCode: HTTP_STATUS_CODE.OK,
                outcome: 'success',
                description: `Updated ${updated.type} ${updated.ticketNumber} status to ${updated.status}`,
                metadata: {
                    supportId: updated._id.toString(),
                    ticketNumber: updated.ticketNumber,
                    type: updated.type,
                    status: updated.status,
                },
                ipAddress: req.ip,
                userAgent: req.get('user-agent'),
            });
        }

        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(`Updated ${updated.ticketNumber} to ${updated.status}`, updated),
        );
    };
}
