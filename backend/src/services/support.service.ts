import { randomBytes } from 'crypto';
import { isDisposableEmail } from 'fakeout';
import { injectable } from 'tsyringe';
import { ISupportRequestDocument } from '../database/models';
import { SupportAdminSummary, SupportRequestRepository, UserRepository } from '../database/repositories';
import { BadRequestError, NotFoundError } from '../errors';
import { enqueueSupportEmail } from '../queues';
import { FeatureSettingsService } from './feature-settings.service';
import {
    ICreateContactUsDto,
    ICreateSupportTicketDto,
    IUpdateSupportStatusDto,
    SupportRequestStatus,
    SupportRequestType,
} from '../types';
import { getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';

const buildReferenceNumber = (prefix: 'CNT' | 'TKT'): string => {
    const token = randomBytes(3).toString('hex').toUpperCase();
    return `${prefix}-${token}`;
};

@injectable()
export class SupportService {
    constructor(
        private readonly supportRequestRepository: SupportRequestRepository,
        private readonly userRepository: UserRepository,
        private readonly featureSettingsService?: FeatureSettingsService,
    ) {}

    public submitContactUs = async (dto: ICreateContactUsDto): Promise<ISupportRequestDocument> => {
        if (isDisposableEmail(dto.email.trim())) {
            throw new BadRequestError(
                'Temporary or disposable email addresses are not allowed for contact requests',
            );
        }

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

        await enqueueSupportEmail({
            kind: 'acknowledgement',
            toEmail: created.email,
            name: created.name,
            referenceNumber: created.ticketNumber,
            type: 'contact',
            subject: created.subject,
        });

        return created;
    };

    public raiseCustomerTicket = async (
        userId: string,
        dto: ICreateSupportTicketDto,
    ): Promise<ISupportRequestDocument> => {
        if (this.featureSettingsService) {
            const platformFeatures = await this.featureSettingsService.getPlatformFeatures();
            if (!platformFeatures.supportTicketsEnabled) {
                throw new BadRequestError('Customer support tickets are currently disabled');
            }
        }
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

        await enqueueSupportEmail({
            kind: 'acknowledgement',
            toEmail: created.email,
            name: created.name,
            referenceNumber: created.ticketNumber,
            type: 'ticket',
            subject: created.subject,
        });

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
            await enqueueSupportEmail({
                kind: 'reply',
                toEmail: updated.email,
                name: updated.name,
                referenceNumber: updated.ticketNumber,
                originalSubject: updated.subject,
                status: updated.status,
                replyMessage: trimmedNote,
            });
        }

        return updated;
    };
}
