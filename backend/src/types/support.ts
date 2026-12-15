export type SupportRequestType = 'contact' | 'ticket';
export type SupportRequestStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type SupportPriority = 'low' | 'medium' | 'high';
export type TicketCategory =
    | 'order_issue'
    | 'payment_refund'
    | 'delivery_delay'
    | 'account_login'
    | 'food_quality'
    | 'other';

export const SUPPORT_REQUEST_TYPES: SupportRequestType[] = ['contact', 'ticket'];
export const SUPPORT_REQUEST_STATUSES: SupportRequestStatus[] = ['open', 'in_progress', 'resolved', 'closed'];
export const SUPPORT_PRIORITIES: SupportPriority[] = ['low', 'medium', 'high'];
export const TICKET_CATEGORIES: TicketCategory[] = [
    'order_issue',
    'payment_refund',
    'delivery_delay',
    'account_login',
    'food_quality',
    'other',
];

export interface ISupportRequest {
    _id: string;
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
    status: SupportRequestStatus;
    adminNote?: string;
    resolvedBy?: string;
    resolvedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export interface ICreateContactUsDto {
    name: string;
    email: string;
    phone?: string;
    subject: string;
    message: string;
}

export interface ICreateSupportTicketDto {
    category: TicketCategory;
    priority: SupportPriority;
    orderReference?: string;
    subject: string;
    message: string;
}

export interface IUpdateSupportStatusDto {
    status: SupportRequestStatus;
    adminNote?: string;
}
