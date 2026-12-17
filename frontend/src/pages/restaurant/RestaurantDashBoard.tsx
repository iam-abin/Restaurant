import { useCallback, useEffect, useState } from 'react';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import DonutLargeOutlinedIcon from '@mui/icons-material/DonutLargeOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { Tooltip } from '@mui/material';

import { DashboardCardData, IAdminReportQuery, IResponse, IRestaurantDashboard } from '../../types';
import { getRestaurantDashboardApi } from '../../api/apiMethods';
import PieChartGraph from '../../components/charts/PieChartGraph';
import DashboardCard from '../../components/cards/DashboardCard';
import DashboardDateFilter from '../../components/common/DashboardDateFilter';
import ApiErrorState from '../../components/common/ApiErrorState';
import {
    cuisineIcon,
    menuIcon,
    ordersIcon,
    totalTurnoverIcon,
} from '../../components/icons/dashboardCard/SvgIcons';

const INITIAL_DASHBOARD_DATA: IRestaurantDashboard = {
    orderStatusData: [],
    totalRevenue: null,
    menusCount: null,
    cuisinesCount: null,
    ordersCount: null,
};

const CARD_ACCENTS = [
    'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70',
    'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70',
    'bg-amber-50 text-amber-600 ring-1 ring-amber-200/70',
    'bg-sky-50 text-sky-600 ring-1 ring-sky-200/70',
];

const RestaurantDashBoard: React.FC = () => {
    const [restaurantDashboardData, setRestaurantDashboardData] =
        useState<IRestaurantDashboard>(INITIAL_DASHBOARD_DATA);
    const [dateQuery, setDateQuery] = useState<IAdminReportQuery>(() => ({
        period: 'today',
        year: new Date().getFullYear(),
        tzOffsetMinutes: new Date().getTimezoneOffset(),
    }));
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const fetchDashboard = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response: IResponse = await getRestaurantDashboardApi(dateQuery);
            setRestaurantDashboardData((response.data as IRestaurantDashboard) ?? INITIAL_DASHBOARD_DATA);
        } catch (err: unknown) {
            setError((err as Error).message || 'Something went wrong');
            setRestaurantDashboardData(INITIAL_DASHBOARD_DATA);
        } finally {
            setIsLoading(false);
        }
    }, [dateQuery]);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    const activeRangeLabel = restaurantDashboardData?.rangeLabel || 'Today';

    const dashboardCardData: DashboardCardData[] = [
        {
            title: 'Revenue',
            number: restaurantDashboardData?.totalRevenue ?? 0,
            icon: totalTurnoverIcon,
            description: `Revenue in ${activeRangeLabel}`,
            symbol: <CurrencyRupeeIcon />,
            isLoading,
            error,
        },
        {
            title: 'Total Menus',
            number: restaurantDashboardData?.menusCount ?? 0,
            icon: menuIcon,
            description: 'Total number of menus available',
            isLoading,
            error,
        },
        {
            title: 'Total Cuisines',
            number: restaurantDashboardData?.cuisinesCount ?? 0,
            icon: cuisineIcon,
            description: 'Total number of cuisines available',
            isLoading,
            error,
        },
        {
            title: 'Orders',
            number: restaurantDashboardData?.ordersCount ?? 0,
            icon: ordersIcon,
            description: `Orders received in ${activeRangeLabel}`,
            isLoading,
            error,
        },
    ];

    return (
        <div className="w-full py-4 space-y-6">
            {/* Date Filter */}
            <DashboardDateFilter
                query={dateQuery}
                onChange={setDateQuery}
                title="Branch Overview"
                subtitle="View branch revenue, orders, and status distribution across Today, Week, Month, Year, or Custom dates."
                rangeLabel={activeRangeLabel}
            />

            {/* Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {dashboardCardData.map((cardData: DashboardCardData, index: number) => (
                    <DashboardCard
                        key={cardData.title}
                        title={cardData.title}
                        number={cardData.number}
                        icon={cardData.icon}
                        description={cardData.description}
                        symbol={cardData.symbol}
                        isLoading={cardData.isLoading}
                        error={cardData.error}
                        accentClass={CARD_ACCENTS[index % CARD_ACCENTS.length]}
                    />
                ))}
            </div>

            {/* Order Status Doughnut Card */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/80 flex items-center justify-center shrink-0">
                            <DonutLargeOutlinedIcon fontSize="small" />
                        </div>
                        <div>
                            <div className="flex items-center gap-1.5">
                                <h2 className="text-base font-bold text-slate-900">
                                    Order Status Distribution
                                </h2>
                                <Tooltip
                                    title="Live breakdown of paid orders across branch fulfillment stages"
                                    arrow
                                >
                                    <InfoOutlinedIcon className="text-slate-400" sx={{ fontSize: 16 }} />
                                </Tooltip>
                            </div>
                            <p className="text-xs text-slate-500">
                                Real-time share of confirmed, preparing, and delivered orders (
                                {activeRangeLabel})
                            </p>
                        </div>
                    </div>
                </div>

                {error ? (
                    <ApiErrorState message={error} onRetry={fetchDashboard} className="py-10" />
                ) : (
                    <PieChartGraph
                        statusCounts={restaurantDashboardData.orderStatusData}
                        isLoading={isLoading}
                    />
                )}
            </section>
        </div>
    );
};

export default RestaurantDashBoard;
