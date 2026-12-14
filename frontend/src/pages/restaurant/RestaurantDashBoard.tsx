import { useCallback, useEffect, useState } from 'react';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';

import { DashboardCardData, IResponse, IRestaurantDashboard } from '../../types';
import { getRestaurantDashboardApi } from '../../api/apiMethods';
import PieChartGraph from '../../components/charts/PieChartGraph';
import DashboardCard from '../../components/cards/DashboardCard';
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

const RestaurantDashBoard: React.FC = () => {
    const [restaurantDashboardData, setRestaurantDashboardData] =
        useState<IRestaurantDashboard>(INITIAL_DASHBOARD_DATA);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const fetchDashboard = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response: IResponse = await getRestaurantDashboardApi();
            setRestaurantDashboardData((response.data as IRestaurantDashboard) ?? INITIAL_DASHBOARD_DATA);
        } catch (err: unknown) {
            setError((err as Error).message || 'Something went wrong');
            setRestaurantDashboardData(INITIAL_DASHBOARD_DATA);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchDashboard();
    }, [fetchDashboard]);

    const dashboardCardData: DashboardCardData[] = [
        {
            title: 'Total Revenue',
            number: restaurantDashboardData?.totalRevenue ?? 0,
            icon: totalTurnoverIcon,
            description: 'Total Revenue amount',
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
            title: 'Total Orders',
            number: restaurantDashboardData?.ordersCount ?? 0,
            icon: ordersIcon,
            description: 'Total orders received',
            isLoading,
            error,
        },
    ];

    return (
        <div className="w-full py-10 space-y-6">
            {/* Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {dashboardCardData.map((cardData: DashboardCardData) => (
                    <DashboardCard
                        key={cardData.title}
                        title={cardData.title}
                        number={cardData.number}
                        icon={cardData.icon}
                        description={cardData.description}
                        symbol={cardData.symbol}
                        isLoading={cardData.isLoading}
                        error={cardData.error}
                    />
                ))}
            </div>

            {/* PieChart */}
            {error ? (
                <div className="bg-white rounded-2xl border border-rose-200/90 shadow-sm">
                    <ApiErrorState message={error} onRetry={fetchDashboard} />
                </div>
            ) : (
                <PieChartGraph statusCounts={restaurantDashboardData.orderStatusData} />
            )}
        </div>
    );
};

export default RestaurantDashBoard;
