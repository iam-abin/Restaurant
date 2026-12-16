import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, InputAdornment, TextField } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import RestaurantMenuOutlinedIcon from '@mui/icons-material/RestaurantMenuOutlined';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';

import ApiErrorState from '../../components/common/ApiErrorState';
import { BranchMenuCardSkeleton } from '../../components/shimmer';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { fetchMenus } from '../../redux/thunk/menusThunk';
import { fetchMyRestaurant } from '../../redux/thunk/restaurantThunk';
import { IMenu, UserRole } from '../../types';
import MenuModal from '../../components/modal/MenuModal';
import MenuCard from '../../components/cards/MenuCard';
import usePagination from '../../hooks/usePagination';
import PaginationButtons from '../../components/pagination/PaginationButtons';
import { DEFAULT_LIMIT_VALUE } from '../../constants';
import { checkRole } from '../../utils';

type MenuFilterKey = 'all' | 'open' | 'closed' | 'featured' | 'hq' | 'branch';

const MENU_FILTER_OPTIONS: { key: MenuFilterKey; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'open', label: 'Open' },
    { key: 'closed', label: 'Closed' },
    { key: 'featured', label: 'Featured' },
    { key: 'hq', label: 'HQ Catalog' },
    { key: 'branch', label: 'Branch Added' },
];

const Menu: React.FC = () => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const { currentPage, handlePageChange, totalNumberOfPages, setTotalNumberOfPages } = usePagination({});
    const [isAddMenuOpen, setIsAddMenuOpen] = useState<boolean>(false);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [activeFilter, setActiveFilter] = useState<MenuFilterKey>('all');

    const authData = useAppSelector((state) => state.authReducer.authData);
    const {
        restaurantData,
        status: restaurantStatus,
        error: restaurantError,
    } = useAppSelector((state) => state.restaurantReducer);
    const {
        menusData: menus,
        status: menusStatus,
        error: menusError,
    } = useAppSelector((state) => state.menusReducer);

    const canManageMenu =
        checkRole(UserRole.BRANCH_ADMIN, authData?.role) || checkRole(UserRole.RESTAURANT, authData?.role);

    const handleMenusDispatch = useCallback(
        (restaurantId: string): void => {
            void dispatch(
                fetchMenus({
                    restaurantId,
                    setTotalNumberOfPages,
                    currentPage,
                    limit: DEFAULT_LIMIT_VALUE,
                }),
            );
        },
        [dispatch, setTotalNumberOfPages, currentPage],
    );

    useEffect(() => {
        const restId = restaurantData?.restaurant._id;
        if (restId) {
            handleMenusDispatch(restId);
        }
    }, [restaurantData?.restaurant._id, handleMenusDispatch]);

    const isLoadingMenu =
        (menusStatus === 'loading' || (!restaurantData && restaurantStatus === 'loading')) &&
        (!menus || menus.length === 0);
    const isMenuFailed = menusStatus === 'failed' || (!restaurantData && restaurantStatus === 'failed');
    const errorMessage = menusError || restaurantError || 'Unable to load branch menu.';

    const handleRetry = (): void => {
        const restId = restaurantData?.restaurant._id;
        if (restId) {
            handleMenusDispatch(restId);
        } else {
            void dispatch(fetchMyRestaurant());
        }
    };

    const menuSummary = useMemo(() => {
        const list = menus ?? [];
        const total = list.length;
        const closed = list.filter((m) => m.isClosed || m.globalDisabled).length;
        const open = total - closed;
        const featured = list.filter((m) => m.featured).length;
        const hqCount = list.filter((m) => m.isGlobal).length;
        return { total, open, closed, featured, hqCount };
    }, [menus]);

    const filteredMenus = useMemo(() => {
        const list = menus ?? [];
        const q = searchQuery.trim().toLowerCase();
        return list.filter((item) => {
            const isUnavailable = Boolean(item.isClosed || item.globalDisabled);
            if (activeFilter === 'open' && isUnavailable) return false;
            if (activeFilter === 'closed' && !isUnavailable) return false;
            if (activeFilter === 'featured' && !item.featured) return false;
            if (activeFilter === 'hq' && !item.isGlobal) return false;
            if (activeFilter === 'branch' && item.isGlobal) return false;

            if (!q) return true;
            const matchName = item.name?.toLowerCase().includes(q);
            const matchDesc = item.description?.toLowerCase().includes(q);
            const matchCuisine = item.cuisine?.toLowerCase().includes(q);
            const matchCat =
                typeof item.categoryId === 'object' && item.categoryId?.name?.toLowerCase().includes(q);
            return Boolean(matchName || matchDesc || matchCuisine || matchCat);
        });
    }, [menus, searchQuery, activeFilter]);

    return (
        <div className="space-y-6 py-2">
            {/* Header & KPI Strip */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                            <RestaurantMenuOutlinedIcon />
                        </div>
                        <div>
                            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                {canManageMenu ? 'Available Menu' : 'Menu Availability'}
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                                {restaurantData?.restaurant?.name
                                    ? `Curate dishes, pricing, and live availability for ${restaurantData.restaurant.name}.`
                                    : 'Add branch dishes, toggle open/closed availability, and manage pricing.'}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                        <button
                            type="button"
                            onClick={handleRetry}
                            disabled={menusStatus === 'loading'}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                            <RefreshOutlinedIcon sx={{ fontSize: 16 }} />
                            Refresh
                        </button>
                        {canManageMenu && (
                            <button
                                type="button"
                                onClick={() => setIsAddMenuOpen(true)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                            >
                                <AddOutlinedIcon sx={{ fontSize: 17 }} />
                                Add Menu Item
                            </button>
                        )}
                    </div>
                </div>

                {menuSummary.total > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Dishes (Page)
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                                {menuSummary.total}
                            </p>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                                Open Now
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">{menuSummary.open}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
                                Closed / Paused
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                                {menuSummary.closed}
                            </p>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                                Featured
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                                {menuSummary.featured}
                            </p>
                        </div>
                        <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 col-span-2 sm:col-span-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                                HQ Catalog
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                                {menuSummary.hqCount}
                            </p>
                        </div>
                    </div>
                )}
            </section>

            {!canManageMenu && (
                <Alert
                    icon={<InfoOutlinedIcon fontSize="small" />}
                    severity="info"
                    sx={{ borderRadius: '14px' }}
                >
                    Executive view: You can toggle menu item availability (open/close). Only your Branch Admin
                    can add or edit menu items.
                </Alert>
            )}

            {/* Search & Filter Toolbar */}
            {menuSummary.total > 0 && (
                <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <TextField
                        size="small"
                        placeholder="Search by dish name, description, cuisine, or category..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        sx={{ width: { xs: '100%', lg: 360 } }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" sx={{ color: '#94a3b8' }} />
                                </InputAdornment>
                            ),
                        }}
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                        {MENU_FILTER_OPTIONS.map((opt) => {
                            const active = activeFilter === opt.key;
                            return (
                                <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => setActiveFilter(opt.key)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                        active
                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Menu List / Grid */}
            {isLoadingMenu ? (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    {Array.from({ length: 4 }).map((_, idx) => (
                        <BranchMenuCardSkeleton key={idx} />
                    ))}
                </div>
            ) : isMenuFailed ? (
                <div className="bg-white rounded-2xl border border-rose-200/90 shadow-sm">
                    <ApiErrorState message={errorMessage} onRetry={handleRetry} />
                </div>
            ) : !menus || menus.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-10 sm:p-14 text-center space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                        <RestaurantMenuOutlinedIcon fontSize="large" />
                    </div>
                    <div className="space-y-1">
                        <h2 className="text-lg font-bold text-slate-900">No Menu Items Available</h2>
                        <p className="text-sm text-slate-500 max-w-md mx-auto">
                            {canManageMenu
                                ? 'Start building your branch menu by adding signature dishes and pricing.'
                                : 'No dishes have been published to this branch yet.'}
                        </p>
                    </div>
                    {canManageMenu ? (
                        <button
                            type="button"
                            onClick={() => setIsAddMenuOpen(true)}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                            <AddOutlinedIcon fontSize="small" />
                            Add First Dish
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={() => navigate('/restaurant/orders')}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                            Go to Orders Queue
                        </button>
                    )}
                </div>
            ) : filteredMenus.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-10 text-center space-y-3">
                    <p className="text-base font-bold text-slate-900">No matching dishes on this page</p>
                    <p className="text-xs text-slate-500">
                        Try clearing your search filter or switching tabs.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            setSearchQuery('');
                            setActiveFilter('all');
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                    >
                        Reset Filters
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                    {filteredMenus.map((menu: IMenu) => (
                        <MenuCard key={menu._id} menu={menu} />
                    ))}
                </div>
            )}

            {totalNumberOfPages > 1 && (
                <div className="flex justify-center pt-2">
                    <PaginationButtons
                        handlePageChange={handlePageChange}
                        numberOfPages={totalNumberOfPages}
                        currentPage={currentPage}
                    />
                </div>
            )}

            {isAddMenuOpen && (
                <MenuModal
                    isOpen={isAddMenuOpen}
                    handleMenusDispatch={handleMenusDispatch}
                    handleClose={() => setIsAddMenuOpen(false)}
                />
            )}
        </div>
    );
};

export default Menu;
