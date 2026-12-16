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
}

export interface IAdminDashboardCard {
    restaurantsCount: number;
    usersCount: number;
    totalTurnover: number;
}

export interface IAdminDashboardGraph {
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
