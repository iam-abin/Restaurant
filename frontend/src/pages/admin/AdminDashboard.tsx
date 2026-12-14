import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { FormControl, InputLabel, MenuItem, Select, SelectChangeEvent, Tooltip } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CurrencyRupeeIcon from '@mui/icons-material/CurrencyRupee';
import SecurityOutlinedIcon from '@mui/icons-material/SecurityOutlined';
import PeopleOutlineOutlinedIcon from '@mui/icons-material/PeopleOutlineOutlined';
import RestaurantOutlinedIcon from '@mui/icons-material/RestaurantOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';

import { CountByMonth, DashboardCardData, UserRole } from '../../types';
import LineGraph from '../../components/charts/LineGraph';
import DashboardCard from '../../components/cards/DashboardCard';
import ApiErrorState from '../../components/common/ApiErrorState';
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
    const [selectedYear, setSelectedYear] = useState<number>(currentYear);
    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, authData?.role);

    useEffect(() => {
        dispatch(fetchAdminDashboardCard());
        dispatch(fetchAdminDashboardGraph({ year: selectedYear }));
    }, [dispatch, selectedYear]);

    const isCardsLoading = cardStatus === 'loading';
    const cardsErrorMessage = cardStatus === 'failed' ? cardError || 'Something went wrong' : null;

    const dashboardCardData: DashboardCardData[] = [
        {
            title: 'Total Turnover',
            number: adminDashboardCardData?.totalTurnover ?? 0,
            icon: totalTurnoverIcon,
            description: 'Amount earned by all restaurants',
            symbol: <CurrencyRupeeIcon sx={{ fontSize: 20 }} />,
            isLoading: isCardsLoading,
            error: cardsErrorMessage,
        },
        {
            title: 'Total Customers',
            number: adminDashboardCardData?.usersCount ?? 0,
            icon: userIcon,
            description: 'Total number of registered customers',
            isLoading: isCardsLoading,
            error: cardsErrorMessage,
        },
        {
            title: 'Total Restaurants',
            number: adminDashboardCardData?.restaurantsCount ?? 0,
            icon: restaurantIcon,
            description: 'Total number of onboarded restaurants',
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
        return [selectedYear];
    }, [adminDashboardGraphData?.minMaxYears, selectedYear]);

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

    const handleYearChange = (event: SelectChangeEvent<number>): void => {
        const year: number = parseInt(event.target.value as unknown as string, 10);
        setSelectedYear(year);
    };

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

            {/* Analytics Chart Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                        <div>
                            <h3 className="text-base font-bold text-slate-900">Registration Growth</h3>
                            <p className="text-xs text-slate-500">
                                Monthly customer & restaurant onboarding trend for {selectedYear}
                            </p>
                        </div>
                        <Tooltip title="Number of registered customers and restaurants by month" arrow>
                            <InfoOutlinedIcon className="text-slate-400" sx={{ fontSize: 18 }} />
                        </Tooltip>
                    </div>

                    <FormControl variant="outlined" size="small" className="w-36">
                        <InputLabel id="year-select-label">Year</InputLabel>
                        <Select
                            labelId="year-select-label"
                            value={selectedYear}
                            onChange={handleYearChange}
                            label="Year"
                        >
                            {availableYears.map((year) => (
                                <MenuItem key={year} value={year}>
                                    {year}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </div>

                <div className="pt-4 w-full overflow-x-auto">
                    {graphStatus === 'failed' ? (
                        <ApiErrorState
                            message={graphError || 'Unable to load registration growth analytics.'}
                            onRetry={() => dispatch(fetchAdminDashboardGraph({ year: selectedYear }))}
                            className="h-[360px] px-4"
                        />
                    ) : adminDashboardGraphData ? (
                        <LineGraph
                            countRestaurantsByMonthArray={mapCountToMonthIndex(
                                adminDashboardGraphData.restaurantsCountByMonth,
                            )}
                            countProfilesByMonthArray={mapCountToMonthIndex(
                                adminDashboardGraphData.profilesCountByMonth,
                            )}
                        />
                    ) : (
                        <div className="h-[360px] flex items-center justify-center text-sm text-slate-400">
                            Loading analytics data...
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
