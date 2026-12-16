import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { InputAdornment, TextField } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';

import ApiErrorState from '../../components/common/ApiErrorState';
import { updateOrderStatusApi } from '../../api/apiMethods';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import OrdersTableRestaurantSkelton from '../../components/shimmer/OrdersTableRestaurantSkelton';
import { IResponse, IRestaurantOrder } from '../../types';
import { hotToastMessage } from '../../utils';
import OrderDetailsModal from '../../components/modal/OrderDetailsModal';
import PaginationButtons from '../../components/pagination/PaginationButtons';
import { formatInrCurrency } from '../../components/chip/OrderChip';
import BranchOrderRow, { NON_UPDATABLE_ORDER_STATUSES } from '../../components/restaurant/BranchOrderRow';
import usePagination from '../../hooks/usePagination';
import { DEFAULT_LIMIT_VALUE } from '../../constants';
import { fetchRestaurantOrders } from '../../redux/thunk/orderThunk';
import { fetchMyRestaurant } from '../../redux/thunk/restaurantThunk';
import { updateOrderStatus } from '../../redux/slice/orderSlice';

type BranchOrderFilter = 'all' | 'confirmed' | 'preparing' | 'outfordelivery' | 'delivered' | 'inactive';

const FILTER_OPTIONS: { key: BranchOrderFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'preparing', label: 'Preparing' },
    { key: 'outfordelivery', label: 'Out for Delivery' },
    { key: 'delivered', label: 'Delivered' },
    { key: 'inactive', label: 'Pending / Cancelled' },
];

const OrdersListPage: React.FC = () => {
    const [selectedOrder, setSelectedOrder] = useState<IRestaurantOrder | null>(null);
    const [modalOpen, setModalOpen] = useState<boolean>(false);
    const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<BranchOrderFilter>('all');

    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const { currentPage, handlePageChange, totalNumberOfPages, setTotalNumberOfPages } = usePagination({});

    const {
        restaurantData,
        status: restaurantStatus,
        error: restaurantError,
    } = useAppSelector((store) => store.restaurantReducer);
    const restaurant = restaurantData?.restaurant;
    const { restaurantOrdersList, status, error } = useAppSelector((store) => store.orderReducer);

    const isOrdersLoading =
        (status === 'loading' || (!restaurant?._id && restaurantStatus === 'loading')) &&
        restaurantOrdersList.length === 0;
    const isOrdersFailed = status === 'failed' || (!restaurant?._id && restaurantStatus === 'failed');
    const ordersErrorMessage = error || restaurantError || 'Unable to load branch orders.';

    const loadOrders = useCallback((): void => {
        if (restaurant?._id) {
            void dispatch(
                fetchRestaurantOrders({
                    restaurantId: restaurant._id,
                    setTotalNumberOfPages,
                    currentPage,
                    limit: DEFAULT_LIMIT_VALUE,
                }),
            );
        } else {
            void dispatch(fetchMyRestaurant());
        }
    }, [restaurant?._id, dispatch, setTotalNumberOfPages, currentPage]);

    useEffect(() => {
        if (restaurant?._id) {
            void dispatch(
                fetchRestaurantOrders({
                    restaurantId: restaurant._id,
                    setTotalNumberOfPages,
                    currentPage,
                    limit: DEFAULT_LIMIT_VALUE,
                }),
            );
        }
    }, [restaurant?._id, currentPage, dispatch, setTotalNumberOfPages]);

    const handleStatusChange = async (orderId: string, newStatus: string): Promise<void> => {
        setUpdatingOrderId(orderId);
        try {
            const response: IResponse | null = await updateOrderStatusApi(orderId, newStatus);
            if (response) {
                hotToastMessage(response.message, 'success');
                dispatch(
                    updateOrderStatus({
                        orderId,
                        status: newStatus,
                    }),
                );
            }
        } catch (err: unknown) {
            hotToastMessage((err as Error).message, 'error');
        } finally {
            setUpdatingOrderId(null);
        }
    };

    const handleViewDetails = (order: IRestaurantOrder): void => {
        setSelectedOrder(order);
        setModalOpen(true);
    };

    const handleCloseModal = (): void => {
        setModalOpen(false);
        setSelectedOrder(null);
    };

    const filteredOrders = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return restaurantOrdersList.filter((order) => {
            if (statusFilter === 'inactive') {
                if (!NON_UPDATABLE_ORDER_STATUSES.includes(order.status)) return false;
            } else if (statusFilter !== 'all' && order.status !== statusFilter) {
                return false;
            }

            if (!q) return true;
            const matchId = order._id?.toLowerCase().includes(q);
            const matchName = order.userDetails?.name?.toLowerCase().includes(q);
            const matchEmail = order.userDetails?.email?.toLowerCase().includes(q);
            const matchPhone = String(order.userDetails?.phone ?? '')
                .toLowerCase()
                .includes(q);
            const matchDish = order.orderedItems?.some((item) => item.name?.toLowerCase().includes(q));
            return Boolean(matchId || matchName || matchEmail || matchPhone || matchDish);
        });
    }, [restaurantOrdersList, searchQuery, statusFilter]);

    const pageSummary = useMemo(() => {
        let preparing = 0;
        let outForDelivery = 0;
        let delivered = 0;
        let revenue = 0;

        restaurantOrdersList.forEach((order) => {
            if (order.status === 'preparing' || order.status === 'confirmed') preparing += 1;
            else if (order.status === 'outfordelivery') outForDelivery += 1;
            else if (order.status === 'delivered') delivered += 1;

            if (!NON_UPDATABLE_ORDER_STATUSES.includes(order.status)) {
                revenue += Number(order.totalAmount) || 0;
            }
        });

        return { total: restaurantOrdersList.length, preparing, outForDelivery, delivered, revenue };
    }, [restaurantOrdersList]);

    return (
        <div className="space-y-6 py-2">
            {/* Header + KPI Strip */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                            <ReceiptLongOutlinedIcon />
                        </div>
                        <div>
                            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                                Branch Orders
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                                {restaurant?.name
                                    ? `Manage kitchen preparation and dispatch status for ${restaurant.name}.`
                                    : 'Review incoming customer orders and advance fulfillment stages.'}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={loadOrders}
                        disabled={status === 'loading'}
                        className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                        <RefreshOutlinedIcon sx={{ fontSize: 16 }} />
                        Refresh Orders
                    </button>
                </div>

                {restaurantOrdersList.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                Orders (Page)
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                                {pageSummary.total}
                            </p>
                        </div>
                        <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                                Active / Preparing
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                                {pageSummary.preparing}
                            </p>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                                Out for Delivery
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                                {pageSummary.outForDelivery}
                            </p>
                        </div>
                        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-sky-700">
                                Delivered
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                                {pageSummary.delivered}
                            </p>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 col-span-2 sm:col-span-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                                Page Paid Value
                            </p>
                            <p className="text-lg font-extrabold text-slate-900 mt-0.5">
                                {formatInrCurrency(pageSummary.revenue)}
                            </p>
                        </div>
                    </div>
                )}
            </section>

            {/* Filter & Search Bar */}
            {restaurantOrdersList.length > 0 && (
                <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <TextField
                        size="small"
                        placeholder="Search by order ID, customer, phone, or dish..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        sx={{ width: { xs: '100%', lg: 340 } }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" sx={{ color: '#94a3b8' }} />
                                </InputAdornment>
                            ),
                        }}
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                        {FILTER_OPTIONS.map((opt) => {
                            const active = statusFilter === opt.key;
                            return (
                                <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => setStatusFilter(opt.key)}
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

            {/* Main Content */}
            {isOrdersLoading ? (
                <OrdersTableRestaurantSkelton rowCount={DEFAULT_LIMIT_VALUE} />
            ) : isOrdersFailed ? (
                <div className="bg-white rounded-2xl border border-rose-200/90 shadow-sm">
                    <ApiErrorState message={ordersErrorMessage} onRetry={loadOrders} />
                </div>
            ) : restaurantOrdersList.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-10 sm:p-14 text-center space-y-4">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                        <StorefrontOutlinedIcon fontSize="large" />
                    </div>
                    <div className="space-y-1">
                        <h2 className="text-lg font-bold text-slate-900">No Orders Yet</h2>
                        <p className="text-sm text-slate-500 max-w-md mx-auto">
                            New customer orders placed at this branch will appear here for preparation and
                            delivery tracking.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => navigate('/restaurant/dashboard')}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-sm font-semibold transition-colors cursor-pointer"
                    >
                        Back to Dashboard
                    </button>
                </div>
            ) : filteredOrders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-10 text-center space-y-3">
                    <p className="text-base font-bold text-slate-900">No matching orders on this page</p>
                    <p className="text-xs text-slate-500">
                        Try adjusting your search query or status filter.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            setSearchQuery('');
                            setStatusFilter('all');
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                    >
                        Reset Filters
                    </button>
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Order & Items</th>
                                    <th className="py-3.5 px-5">Customer</th>
                                    <th className="py-3.5 px-5">Total</th>
                                    <th className="py-3.5 px-5">Status</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {filteredOrders.map((order) => (
                                    <BranchOrderRow
                                        key={order._id}
                                        order={order}
                                        isUpdating={updatingOrderId === order._id}
                                        onStatusChange={(id, next) => void handleStatusChange(id, next)}
                                        onViewDetails={handleViewDetails}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>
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

            {selectedOrder && (
                <OrderDetailsModal
                    modalOpen={modalOpen}
                    handleCloseModal={handleCloseModal}
                    selectedOrder={selectedOrder}
                />
            )}
        </div>
    );
};

export default OrdersListPage;
