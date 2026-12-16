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
    resolvedAt?: string;
    createdAt: string;
    updatedAt: string;
}

export interface ISupportAdminSummary {
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    contacts: number;
    tickets: number;
}

export interface ISupportAdminListResponse {
    items: ISupportRequest[];
    totalCount: number;
    numberOfPages: number;
    currentPage: number;
    summary: ISupportAdminSummary;
}

export interface ICustomerTicketsResponse {
    items: ISupportRequest[];
    totalCount: number;
    numberOfPages: number;
    currentPage: number;
}
