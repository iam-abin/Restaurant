import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Tooltip } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import PeopleOutlineOutlinedIcon from '@mui/icons-material/PeopleOutlineOutlined';
import RestaurantOutlinedIcon from '@mui/icons-material/RestaurantOutlined';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';

import { CountByMonth, DashboardCardData, IAdminReportQuery, RevenueByMonth, UserRole } from '../../types';
import RevenueLineGraph from '../../components/charts/RevenueLineGraph';
import CustomerBarGraph from '../../components/charts/CustomerBarGraph';
import DashboardCard from '../../components/cards/DashboardCard';
import DashboardDateFilter from '../../components/common/DashboardDateFilter';
import ApiErrorState from '../../components/common/ApiErrorState';
import { LineGraphSkeleton } from '../../components/shimmer';
import { months } from '../../constants';
import { restaurantIcon, totalTurnoverIcon, userIcon } from '../../components/icons/dashboardCard/SvgIcons';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { fetchAdminDashboardCard, fetchAdminDashboardGraph } from '../../redux/thunk/dashboardThunk';
import { checkRole } from '../../utils';

const CARD_ACCENTS = [
    'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70',
    'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70',
    'bg-amber-50 text-amber-600 ring-1 ring-amber-200/70',
];

const AdminDashboard: React.FC = () => {
    const dispatch = useAppDispatch();
    const { authData } = useAppSelector((store) => store.authReducer);
    const {
        adminDashboardCardData,
        adminDashboardGraphData,
        cardStatus,
        cardError,
        graphStatus,
        graphError,
    } = useAppSelector((store) => store.dashboardReducer);

    const currentYear = new Date().getFullYear();
    const [dateQuery, setDateQuery] = useState<IAdminReportQuery>(() => ({
        period: 'today',
        year: currentYear,
        tzOffsetMinutes: new Date().getTimezoneOffset(),
    }));
    const [showBranchesComparison, setShowBranchesComparison] = useState<boolean>(false);
    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, authData?.role);

    useEffect(() => {
        dispatch(fetchAdminDashboardCard(dateQuery));
        dispatch(fetchAdminDashboardGraph(dateQuery));
    }, [dispatch, dateQuery]);

    const isCardsLoading = cardStatus === 'loading';
    const cardsErrorMessage = cardStatus === 'failed' ? cardError || 'Something went wrong' : null;
    const activeRangeLabel =
        adminDashboardCardData?.rangeLabel || adminDashboardGraphData?.rangeLabel || 'Today';

    const dashboardCardData: DashboardCardData[] = [
        {
            title: 'Turnover',
            number: adminDashboardCardData?.totalTurnover ?? 0,
            icon: totalTurnoverIcon,
            description: `Amount earned in ${activeRangeLabel}`,
            symbol: <CurrencyRupeeIcon sx={{ fontSize: 20 }} />,
            isLoading: isCardsLoading,
            error: cardsErrorMessage,
        },
        {
            title: 'New Customers',
            number: adminDashboardCardData?.usersCount ?? 0,
            icon: userIcon,
            description: `Customers joined in ${activeRangeLabel}`,
            isLoading: isCardsLoading,
            error: cardsErrorMessage,
        },
        {
            title: 'New Restaurants',
            number: adminDashboardCardData?.restaurantsCount ?? 0,
            icon: restaurantIcon,
            description: `Branches onboarded in ${activeRangeLabel}`,
            isLoading: isCardsLoading,
            error: cardsErrorMessage,
        },
    ];

    const availableYears = useMemo(() => {
        const minY = adminDashboardGraphData?.minMaxYears?.minYear;
        const maxY = adminDashboardGraphData?.minMaxYears?.maxYear;
        if (minY !== null && minY !== undefined && maxY !== null && maxY !== undefined && maxY >= minY) {
            return Array.from({ length: maxY - minY + 1 }, (_, index) => minY + index);
        }
        return [currentYear];
    }, [adminDashboardGraphData?.minMaxYears, currentYear]);

    const mapCountToMonthIndex = (countByMonth: CountByMonth[] = []): number[] => {
        const numberOfMonths = 12;
        const monthArray: number[] = new Array(numberOfMonths).fill(0);

        countByMonth.forEach((currentCountByMonth: CountByMonth) => {
            if (
                currentCountByMonth &&
                currentCountByMonth.month >= 1 &&
                currentCountByMonth.month <= numberOfMonths
            ) {
                monthArray[currentCountByMonth.month - 1] = currentCountByMonth.count;
            }
        });

        return monthArray;
    };

    const timeline = adminDashboardGraphData?.timeline;
    const hasTimeline = Array.isArray(timeline) && timeline.length > 0;

    const chartLabels = hasTimeline ? timeline.map((p) => p.label) : months;

    const customerSource =
        adminDashboardGraphData?.customersCountByMonth ?? adminDashboardGraphData?.profilesCountByMonth ?? [];
    const fallbackCustomers = mapCountToMonthIndex(customerSource);
    const fallbackRestaurants = mapCountToMonthIndex(adminDashboardGraphData?.restaurantsCountByMonth);

    const fallbackRevenue = new Array<number>(12).fill(0);
    const fallbackOrdersCount = new Array<number>(12).fill(0);
    (adminDashboardGraphData?.revenueByMonth ?? ([] as RevenueByMonth[])).forEach((entry) => {
        if (entry && entry.month >= 1 && entry.month <= 12) {
            fallbackRevenue[entry.month - 1] = entry.revenue;
            fallbackOrdersCount[entry.month - 1] = entry.ordersCount;
        }
    });

    const chartRevenue = hasTimeline ? timeline.map((p) => p.revenue) : fallbackRevenue;
    const chartOrdersCount = hasTimeline ? timeline.map((p) => p.orders) : fallbackOrdersCount;
    const chartCustomers = hasTimeline ? timeline.map((p) => p.newCustomers) : fallbackCustomers;
    const chartRestaurants = hasTimeline ? timeline.map((p) => p.newBranches) : fallbackRestaurants;

    const totalRangeRevenue = chartRevenue.reduce((sum, val) => sum + val, 0);
    const totalRangeOrders = chartOrdersCount.reduce((sum, val) => sum + val, 0);
    const maxRevenueVal = Math.max(...chartRevenue, 0);
    const peakRevenueLabel = maxRevenueVal > 0 ? chartLabels[chartRevenue.indexOf(maxRevenueVal)] : '—';

    const totalNewCustomers = chartCustomers.reduce((sum, val) => sum + val, 0);
    const bucketCount = Math.max(chartLabels.length, 1);
    const avgCustomersPerBucket = (totalNewCustomers / bucketCount).toFixed(1);
    const maxCustomerVal = Math.max(...chartCustomers, 0);
    const peakCustomerLabel = maxCustomerVal > 0 ? chartLabels[chartCustomers.indexOf(maxCustomerVal)] : '—';

    const granularityWord =
        adminDashboardGraphData?.groupBy === 'hour'
            ? 'hr'
            : adminDashboardGraphData?.groupBy === 'day'
              ? 'day'
              : 'mo';

    return (
        <div className="space-y-6">
            {/* Hero / Welcome Banner */}
            <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-7 shadow-sm border border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                <div>
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-semibold mb-3">
                        {isSuperAdmin ? 'Super Admin Command Center' : 'Admin Operations Console'}
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                        Welcome back, {authData?.name || 'Administrator'}
                    </h2>
                    <p className="text-slate-300 text-sm mt-1 max-w-2xl">
                        Track platform-wide turnover, customer adoption, and restaurant onboarding across the
                        network.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2.5 shrink-0">
                    <Link
                        to="/admin/users"
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors"
                    >
                        <PeopleOutlineOutlinedIcon sx={{ fontSize: 16 }} />
                        Customers
                    </Link>
                    <Link
                        to="/admin/restaurants"
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors"
                    >
                        <RestaurantOutlinedIcon sx={{ fontSize: 16 }} />
                        Branches
                    </Link>
                    {isSuperAdmin && (
                        <Link
                            to="/admin/roles-permissions"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-xs font-semibold text-white shadow-lg shadow-indigo-500/25 transition-colors"
                        >
                            <SecurityOutlinedIcon sx={{ fontSize: 16 }} />
                            Roles & Staff
                            <ArrowForwardIcon sx={{ fontSize: 14 }} />
                        </Link>
                    )}
                </div>
            </div>

            {/* Date Filter Bar */}
            <DashboardDateFilter
                query={dateQuery}
                onChange={setDateQuery}
                title="Platform Performance Period"
                subtitle="Filter KPI cards, revenue trends, and customer growth across Today, Week, Month, Year, or Custom dates."
                rangeLabel={activeRangeLabel}
                availableYears={availableYears}
            />

            {/* KPI Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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

            {/* Dual Analytics Charts Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Revenue Area Line Chart */}
                <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/80 flex items-center justify-center shrink-0">
                                <TrendingUpOutlinedIcon fontSize="small" />
                            </div>
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <h4 className="text-base font-bold text-slate-900">Revenue Trend</h4>
                                    <Tooltip
                                        title="Gross turnover from paid orders across all branches in selected range"
                                        arrow
                                    >
                                        <InfoOutlinedIcon className="text-slate-400" sx={{ fontSize: 16 }} />
                                    </Tooltip>
                                </div>
                                <p className="text-xs text-slate-500">
                                    Paid order revenue ({activeRangeLabel})
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold tabular-nums">
                                ₹{totalRangeRevenue.toLocaleString('en-IN')}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                                {totalRangeOrders} orders
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                                Peak: {peakRevenueLabel}
                            </span>
                        </div>
                    </div>

                    <div className="pt-4 w-full overflow-x-auto">
                        {graphStatus === 'failed' ? (
                            <ApiErrorState
                                message={graphError || 'Unable to load revenue analytics.'}
                                onRetry={() => dispatch(fetchAdminDashboardGraph(dateQuery))}
                                className="h-[340px] px-4"
                            />
                        ) : adminDashboardGraphData ? (
                            <RevenueLineGraph
                                monthlyRevenue={chartRevenue}
                                monthlyOrdersCount={chartOrdersCount}
                                labels={chartLabels}
                            />
                        ) : (
                            <LineGraphSkeleton />
                        )}
                    </div>
                </section>

                {/* New Customer Registration Bar Chart */}
                <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col">
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                        <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/80 flex items-center justify-center shrink-0">
                                <PersonAddAlt1OutlinedIcon fontSize="small" />
                            </div>
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <h4 className="text-base font-bold text-slate-900">
                                        New Customer Registrations
                                    </h4>
                                    <Tooltip
                                        title="Count of newly registered customer accounts in selected range"
                                        arrow
                                    >
                                        <InfoOutlinedIcon className="text-slate-400" sx={{ fontSize: 16 }} />
                                    </Tooltip>
                                </div>
                                <p className="text-xs text-slate-500">
                                    Customer signups ({activeRangeLabel})
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold tabular-nums">
                                {totalNewCustomers} signups
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                                Avg {avgCustomersPerBucket}/{granularityWord}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                                Peak: {peakCustomerLabel}
                            </span>
                            <button
                                type="button"
                                onClick={() => setShowBranchesComparison((prev) => !prev)}
                                className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                                    showBranchesComparison
                                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                {showBranchesComparison ? 'Hide Branches' : '+ Branches'}
                            </button>
                        </div>
                    </div>

                    <div className="pt-4 w-full overflow-x-auto">
                        {graphStatus === 'failed' ? (
                            <ApiErrorState
                                message={graphError || 'Unable to load customer registration analytics.'}
                                onRetry={() => dispatch(fetchAdminDashboardGraph(dateQuery))}
                                className="h-[340px] px-4"
                            />
                        ) : adminDashboardGraphData ? (
                            <CustomerBarGraph
                                monthlyCustomers={chartCustomers}
                                monthlyRestaurants={chartRestaurants}
                                showBranchesComparison={showBranchesComparison}
                                labels={chartLabels}
                            />
                        ) : (
                            <LineGraphSkeleton />
                        )}
                    </div>
                </section>
            </div>
        </div>
    );
};

export default AdminDashboard;
