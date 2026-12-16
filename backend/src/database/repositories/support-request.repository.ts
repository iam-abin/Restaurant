import { FilterQuery } from 'mongoose';
import { injectable } from 'tsyringe';
import { ISupportRequestDocument, SupportRequestModel } from '../models';
import { SupportPriority, SupportRequestStatus, SupportRequestType, TicketCategory } from '../../types';

export interface CreateSupportRequestRecordInput {
    type: SupportRequestType;
    ticketNumber: string;
    userId?: string;
    name: string;
    email: string;
    phone?: string;
    category?: TicketCategory;
    priority: SupportPriority;
    orderReference?: string;
    subject: string;
    message: string;
}

export interface SupportAdminSummary {
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    contacts: number;
    tickets: number;
}

@injectable()
export class SupportRequestRepository {
    public create = async (data: CreateSupportRequestRecordInput): Promise<ISupportRequestDocument> => {
        return SupportRequestModel.create(data);
    };

    public findById = async (id: string): Promise<ISupportRequestDocument | null> => {
        return SupportRequestModel.findById(id).exec();
    };

    public findCustomerTicketsPaginated = async (params: {
        userId: string;
        status?: SupportRequestStatus;
        skip: number;
        limit: number;
    }): Promise<{ items: ISupportRequestDocument[]; totalCount: number }> => {
        const filter: FilterQuery<ISupportRequestDocument> = {
            userId: params.userId,
            type: 'ticket',
            ...(params.status ? { status: params.status } : {}),
        };

        const [items, totalCount] = await Promise.all([
            SupportRequestModel.find(filter)
                .sort({ createdAt: -1 })
                .skip(params.skip)
                .limit(params.limit)
                .exec(),
            SupportRequestModel.countDocuments(filter),
        ]);

        return { items, totalCount };
    };

    public findAdminPaginated = async (params: {
        type?: SupportRequestType;
        status?: SupportRequestStatus;
        search?: string;
        skip: number;
        limit: number;
    }): Promise<{
        items: ISupportRequestDocument[];
        totalCount: number;
        summary: SupportAdminSummary;
    }> => {
        const filter: FilterQuery<ISupportRequestDocument> = {};
        if (params.type) filter.type = params.type;
        if (params.status) filter.status = params.status;
        if (params.search) {
            const regex = new RegExp(params.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            filter.$or = [
                { ticketNumber: regex },
                { name: regex },
                { email: regex },
                { subject: regex },
                { orderReference: regex },
            ];
        }

        const [
            items,
            totalCount,
            totalAll,
            openCount,
            inProgressCount,
            resolvedCount,
            contactsCount,
            ticketsCount,
        ] = await Promise.all([
            SupportRequestModel.find(filter)
                .sort({ createdAt: -1 })
                .skip(params.skip)
                .limit(params.limit)
                .exec(),
            SupportRequestModel.countDocuments(filter),
            SupportRequestModel.countDocuments({}),
            SupportRequestModel.countDocuments({ status: 'open' }),
            SupportRequestModel.countDocuments({ status: 'in_progress' }),
            SupportRequestModel.countDocuments({ status: { $in: ['resolved', 'closed'] } }),
            SupportRequestModel.countDocuments({ type: 'contact' }),
            SupportRequestModel.countDocuments({ type: 'ticket' }),
        ]);

        return {
            items,
            totalCount,
            summary: {
                total: totalAll,
                open: openCount,
                inProgress: inProgressCount,
                resolved: resolvedCount,
                contacts: contactsCount,
                tickets: ticketsCount,
            },
        };
    };

    public updateStatusById = async (
        id: string,
        update: {
            status: SupportRequestStatus;
            adminNote?: string;
            resolvedBy?: string;
            resolvedAt?: Date | null;
        },
    ): Promise<ISupportRequestDocument | null> => {
        return SupportRequestModel.findByIdAndUpdate(id, { $set: update }, { new: true }).exec();
    };
}
