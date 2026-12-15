import { randomBytes } from 'crypto';
import { injectable } from 'tsyringe';
import { ISupportRequestDocument } from '../database/models';
import { SupportAdminSummary, SupportRequestRepository, UserRepository } from '../database/repositories';
import { NotFoundError } from '../errors';
import {
    getSupportAcknowledgementEmailTemplate,
    getSupportReplyEmailTemplate,
} from '../templates/supportEmail';
import {
    ICreateContactUsDto,
    ICreateSupportTicketDto,
    IEmailTemplate,
    IUpdateSupportStatusDto,
    SupportRequestStatus,
    SupportRequestType,
} from '../types';
import {
    getPaginationSkipValue,
    getPaginationTotalNumberOfPages,
    sendEmail,
    winstonLogError,
} from '../utils';

const buildReferenceNumber = (prefix: 'CNT' | 'TKT'): string => {
    const token = randomBytes(3).toString('hex').toUpperCase();
    return `${prefix}-${token}`;
};

@injectable()
export class SupportService {
    constructor(
        private readonly supportRequestRepository: SupportRequestRepository,
        private readonly userRepository: UserRepository,
    ) {}

    private deliverEmailSafely = async (
        toEmail: string,
        template: IEmailTemplate,
        context: string,
    ): Promise<void> => {
        try {
            await sendEmail(toEmail, template);
        } catch (error: unknown) {
            winstonLogError(error instanceof Error ? error : new Error(String(error)), context);
        }
    };

    public submitContactUs = async (dto: ICreateContactUsDto): Promise<ISupportRequestDocument> => {
        const created = await this.supportRequestRepository.create({
            type: 'contact',
            ticketNumber: buildReferenceNumber('CNT'),
            name: dto.name.trim(),
            email: dto.email.trim().toLowerCase(),
            phone: dto.phone?.trim() || undefined,
            priority: 'medium',
            subject: dto.subject.trim(),
            message: dto.message.trim(),
        });

        await this.deliverEmailSafely(
            created.email,
            getSupportAcknowledgementEmailTemplate({
                name: created.name,
                referenceNumber: created.ticketNumber,
                type: 'contact',
                subject: created.subject,
            }),
            `Contact acknowledgement email for ${created.ticketNumber}`,
        );

        return created;
    };

    public raiseCustomerTicket = async (
        userId: string,
        dto: ICreateSupportTicketDto,
    ): Promise<ISupportRequestDocument> => {
        const user = await this.userRepository.findUserById(userId);
        if (!user) {
            throw new NotFoundError('Customer account not found');
        }

        const created = await this.supportRequestRepository.create({
            type: 'ticket',
            ticketNumber: buildReferenceNumber('TKT'),
            userId,
            name: user.name,
            email: user.email,
            phone: user.phone ? String(user.phone) : undefined,
            category: dto.category,
            priority: dto.priority,
            orderReference: dto.orderReference?.trim() || undefined,
            subject: dto.subject.trim(),
            message: dto.message.trim(),
        });

        await this.deliverEmailSafely(
            created.email,
            getSupportAcknowledgementEmailTemplate({
                name: created.name,
                referenceNumber: created.ticketNumber,
                type: 'ticket',
                subject: created.subject,
            }),
            `Ticket acknowledgement email for ${created.ticketNumber}`,
        );

        return created;
    };

    public listCustomerTickets = async (params: {
        userId: string;
        page: number;
        limit: number;
        status?: SupportRequestStatus;
    }): Promise<{
        items: ISupportRequestDocument[];
        totalCount: number;
        numberOfPages: number;
        currentPage: number;
    }> => {
        const pageNumber = Math.max(Math.trunc(params.page) || 1, 1);
        const limitNumber = Math.min(Math.max(Math.trunc(params.limit) || 10, 1), 100);
        const skip = getPaginationSkipValue(pageNumber, limitNumber);
        const { items, totalCount } = await this.supportRequestRepository.findCustomerTicketsPaginated({
            userId: params.userId,
            status: params.status,
            skip,
            limit: limitNumber,
        });

        return {
            items,
            totalCount,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, limitNumber),
            currentPage: pageNumber,
        };
    };

    public listAdminSupportRequests = async (params: {
        page: number;
        limit: number;
        type?: SupportRequestType;
        status?: SupportRequestStatus;
        search?: string;
    }): Promise<{
        items: ISupportRequestDocument[];
        totalCount: number;
        numberOfPages: number;
        currentPage: number;
        summary: SupportAdminSummary;
    }> => {
        const pageNumber = Math.max(Math.trunc(params.page) || 1, 1);
        const limitNumber = Math.min(Math.max(Math.trunc(params.limit) || 10, 1), 100);
        const skip = getPaginationSkipValue(pageNumber, limitNumber);
        const { items, totalCount, summary } = await this.supportRequestRepository.findAdminPaginated({
            type: params.type,
            status: params.status,
            search: params.search?.trim() || undefined,
            skip,
            limit: limitNumber,
        });

        return {
            items,
            totalCount,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, limitNumber),
            currentPage: pageNumber,
            summary,
        };
    };

    public updateSupportRequestStatus = async (
        id: string,
        adminUserId: string,
        dto: IUpdateSupportStatusDto,
    ): Promise<ISupportRequestDocument> => {
        const existing = await this.supportRequestRepository.findById(id);
        if (!existing) {
            throw new NotFoundError('Support inquiry or ticket not found');
        }

        const isTerminal = dto.status === 'resolved' || dto.status === 'closed';
        const updated = await this.supportRequestRepository.updateStatusById(id, {
            status: dto.status,
            ...(dto.adminNote !== undefined ? { adminNote: dto.adminNote.trim() } : {}),
            resolvedBy: isTerminal ? adminUserId : undefined,
            resolvedAt: isTerminal ? new Date() : null,
        });

        if (!updated) {
            throw new NotFoundError('Support inquiry or ticket not found');
        }

        const trimmedNote = dto.adminNote?.trim();
        // Pre-login Contact Us inquiries receive Super Admin's reply via email;
        // logged-in customer tickets display admin replies in Ticket View Details.
        if (updated.type === 'contact' && trimmedNote) {
            await this.deliverEmailSafely(
                updated.email,
                getSupportReplyEmailTemplate({
                    name: updated.name,
                    referenceNumber: updated.ticketNumber,
                    originalSubject: updated.subject,
                    status: updated.status,
                    replyMessage: trimmedNote,
                }),
                `Contact reply email for ${updated.ticketNumber}`,
            );
        }

        return updated;
    };
}
