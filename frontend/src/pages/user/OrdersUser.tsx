import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import SearchIcon from '@mui/icons-material/Search';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import { InputAdornment, TextField } from '@mui/material';

import { getMyOrdersApi } from '../../api/apiMethods';
import { IResponse, IRestaurantOrder, Orders } from '../../types';
import OrderDetailsModal from '../../components/modal/OrderDetailsModal';
import OrderCardSkelton from '../../components/shimmer/OrderCardSkelton';
import PaginationButtons from '../../components/pagination/PaginationButtons';
import OrderCard from '../../components/cards/OrderCard';
import ApiErrorState from '../../components/common/ApiErrorState';
import usePagination from '../../hooks/usePagination';
import { DEFAULT_LIMIT_VALUE } from '../../constants';

type OrderFilterTab = 'all' | 'active' | 'delivered' | 'inactive';

const FILTER_TABS: { key: OrderFilterTab; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'delivered', label: 'Delivered' },
    { key: 'inactive', label: 'Pending / Cancelled' },
];

const OrdersUser: React.FC = () => {
    const [loading, setLoading] = useState<boolean>(true);
    const [hasError, setHasError] = useState<boolean>(false);
    const [selectedOrder, setSelectedOrder] = useState<IRestaurantOrder | null>(null);
    const [modalOpen, setModalOpen] = useState<boolean>(false);
    const [orders, setOrders] = useState<IRestaurantOrder[]>([]);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [activeFilter, setActiveFilter] = useState<OrderFilterTab>('all');
    const navigate = useNavigate();
    const { currentPage, handlePageChange, totalNumberOfPages, setTotalNumberOfPages } = usePagination({});

    const loadOrders = useCallback(async (): Promise<void> => {
        try {
            setLoading(true);
            setHasError(false);
            const response: IResponse = await getMyOrdersApi(currentPage, DEFAULT_LIMIT_VALUE);
            const payload = response.data as Orders;
            setOrders(payload?.orders ?? []);
            setTotalNumberOfPages(payload?.numberOfPages || 1);
        } catch {
            setOrders([]);
            setTotalNumberOfPages(1);
            setHasError(true);
        } finally {
            setLoading(false);
        }
    }, [currentPage, setTotalNumberOfPages]);

    useEffect(() => {
        void loadOrders();
    }, [loadOrders]);

    const filteredOrders = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return orders.filter((order) => {
            if (activeFilter === 'active') {
                if (!['confirmed', 'preparing', 'outfordelivery'].includes(order.status)) return false;
            } else if (activeFilter === 'delivered') {
                if (order.status !== 'delivered') return false;
            } else if (activeFilter === 'inactive') {
                if (!['pending', 'failed', 'cancelled'].includes(order.status)) return false;
            }

            if (!q) return true;
            const matchId = order._id?.toLowerCase().includes(q);
            const matchRestaurant = order.restaurantDetails?.name?.toLowerCase().includes(q);
            const matchItem = order.orderedItems?.some((item) => item.name?.toLowerCase().includes(q));
            return Boolean(matchId || matchRestaurant || matchItem);
        });
    }, [orders, searchQuery, activeFilter]);

    const handleOrderDetailsModalOpen = (order: IRestaurantOrder): void => {
        setSelectedOrder(order);
        setModalOpen(true);
    };

    const handleCloseModal = (): void => {
        setModalOpen(false);
        setSelectedOrder(null);
    };

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
            {/* Header */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                        <ReceiptLongOutlinedIcon />
                    </div>
                    <div>
                        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                            My Orders
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                            Track live preparation status, inspect itemized receipts, and download PDF
                            invoices.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => void loadOrders()}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                    <RefreshOutlinedIcon sx={{ fontSize: 16 }} />
                    Refresh
                </button>
            </section>

            {/* Search & Status Filter Bar */}
            {orders.length > 0 && (
                <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <TextField
                        size="small"
                        placeholder="Search by order ID, restaurant, or dish..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        sx={{ width: { xs: '100%', md: 320 } }}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <SearchIcon fontSize="small" sx={{ color: '#94a3b8' }} />
                                </InputAdornment>
                            ),
                        }}
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                        {FILTER_TABS.map((tab) => {
                            const active = activeFilter === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveFilter(tab.key)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                        active
                                            ? 'bg-orange-600 text-white border-orange-600'
                                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Orders List */}
            <div className="space-y-4">
                {loading && orders.length === 0 ? (
                    Array.from(new Array(DEFAULT_LIMIT_VALUE)).map((_, index: number) => (
                        <OrderCardSkelton key={index} />
                    ))
                ) : hasError ? (
                    <div className="bg-white rounded-2xl border border-rose-200 shadow-sm">
                        <ApiErrorState
                            message="Unable to load your order history right now."
                            onRetry={() => void loadOrders()}
                        />
                    </div>
                ) : orders.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-10 sm:p-14 text-center space-y-4">
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center">
                            <StorefrontOutlinedIcon fontSize="large" />
                        </div>
                        <div className="space-y-1">
                            <h2 className="text-lg font-bold text-slate-900">No Orders Yet</h2>
                            <p className="text-sm text-slate-500 max-w-md mx-auto">
                                Once you place an order from a restaurant branch, you can track its progress
                                and download invoices here.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => navigate('/')}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-orange-600 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                            Explore Restaurants
                        </button>
                    </div>
                ) : filteredOrders.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-10 text-center space-y-3">
                        <p className="text-base font-bold text-slate-900">No matching orders on this page</p>
                        <p className="text-xs text-slate-500">
                            Try clearing your search filter or switching status tabs.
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
                    filteredOrders.map((order: IRestaurantOrder) => (
                        <OrderCard
                            key={order._id}
                            order={order}
                            handleModalOpen={handleOrderDetailsModalOpen}
                        />
                    ))
                )}
            </div>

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

export default OrdersUser;
