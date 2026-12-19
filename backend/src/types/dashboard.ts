export interface IOrderStatusWithCounts {
    status: string;
    count: number;
}

export interface IRestaurantDashboard {
    orderStatusData: IOrderStatusWithCounts[];
    totalRevenue: number;
    menusCount: number;
    cuisinesCount: number;
    ordersCount: number;
    period?: ReportPeriod;
    rangeLabel?: string;
}

export interface IAdminDashboardCard {
    restaurantsCount: number;
    usersCount: number;
    totalTurnover: number;
    period?: ReportPeriod;
    rangeLabel?: string;
}

export interface IAdminDashboardGraph {
    period?: ReportPeriod;
    rangeLabel?: string;
    groupBy?: 'hour' | 'day' | 'month';
    timeline?: IReportTimelinePoint[];
    restaurantsCountByMonth: CountByMonth[];
    profilesCountByMonth: CountByMonth[];
    customersCountByMonth: CountByMonth[];
    revenueByMonth: RevenueByMonth[];
    minMaxYears: MinMaxYears;
}

type Count = {
    count: number;
};

export type CountByMonth = Count & {
    month: number;
};

export type RevenueByMonth = {
    month: number;
    revenue: number;
    ordersCount: number;
};

export type Year = {
    year: number;
};

export type MinMaxYears = {
    minYear: number | null;
    maxYear: number | null;
};

export type ReportPeriod = 'today' | 'week' | 'month' | 'year' | 'custom';

export interface IAdminReportQuery {
    period?: ReportPeriod;
    year?: number;
    startDate?: string;
    endDate?: string;
    tzOffsetMinutes?: number;
}

export interface IAdminReportSummary {
    totalOrders: number;
    totalRevenue: number;
    averageOrderValue: number;
    deliveredOrders: number;
    cancelledOrFailedOrders: number;
    stripeOrders: number;
    stripeRevenue: number;
    codOrders: number;
    codRevenue: number;
    newCustomers: number;
    newBranches: number;
}

export interface IReportTimelinePoint {
    key: string;
    label: string;
    orders: number;
    revenue: number;
    newCustomers: number;
    newBranches: number;
}

export interface IReportBranchRow {
    restaurantId: string;
    branchName: string;
    ordersCount: number;
    deliveredCount: number;
    stripeRevenue: number;
    codRevenue: number;
    revenue: number;
}

export interface IReportOrderRow {
    orderId: string;
    createdAt: string;
    customerName: string;
    customerEmail: string;
    branchName: string;
    paymentMethod: 'stripe' | 'cod';
    paymentStatus: string;
    status: string;
    totalAmount: number;
}

export interface IAdminReportResponse {
    period: ReportPeriod;
    rangeLabel: string;
    startDate: string;
    endDate: string;
    groupBy: 'hour' | 'day' | 'month';
    summary: IAdminReportSummary;
    timeline: IReportTimelinePoint[];
    branchBreakdown: IReportBranchRow[];
    orders: IReportOrderRow[];
    minMaxYears: MinMaxYears;
}
