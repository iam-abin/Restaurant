import React from 'react';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import RestaurantOutlinedIcon from '@mui/icons-material/RestaurantOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import { IRestaurantOrder } from '../../types';
import { formatDateWithTime } from '../../utils';
import ChipCustom, {
    formatInrCurrency,
    formatOrderTypeLabel,
    formatPaymentModeLabel,
    getShortOrderId,
} from '../chip/OrderChip';

interface IOrderCardProps {
    order: IRestaurantOrder;
    handleModalOpen: (order: IRestaurantOrder) => void;
}

const OrderCard: React.FC<IOrderCardProps> = ({ order, handleModalOpen }) => {
    const items = order.orderedItems ?? [];
    const previewItems = items.slice(0, 3);
    const remainingCount = Math.max(0, items.length - previewItems.length);
    const totalUnits = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const orderTypeLabel = formatOrderTypeLabel(order.orderType);
    const paymentModeLabel = formatPaymentModeLabel(order.paymentMethod);
    const leadImage = items[0]?.imageUrl;

    return (
        <article className="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:border-orange-300 hover:shadow-md transition-all p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {/* Dish Image Thumbnail */}
                <div className="relative w-full sm:w-24 h-40 sm:h-24 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                    {leadImage ? (
                        <img
                            src={leadImage}
                            alt={items[0]?.name || 'Ordered dish'}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <FastfoodOutlinedIcon className="text-slate-400" fontSize="large" />
                    )}
                    {totalUnits > 1 && (
                        <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-full bg-slate-950/80 text-white text-[10px] font-bold">
                            {totalUnits} items
                        </span>
                    )}
                </div>

                {/* Center Info */}
                <div className="flex-1 min-w-0 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900 truncate">
                                <StorefrontOutlinedIcon
                                    sx={{ fontSize: 17 }}
                                    className="text-orange-500 shrink-0"
                                />
                                {order.restaurantDetails?.name || 'Restro Branch'}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-mono font-semibold text-slate-600">
                                {getShortOrderId(order._id)}
                            </span>
                        </div>

                        <div className="sm:hidden">
                            <ChipCustom status={order.status} />
                        </div>
                    </div>

                    {/* Item Badges */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        {previewItems.map((item, idx) => (
                            <span
                                key={`${item.name}-${idx}`}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
                            >
                                <span className="font-bold text-orange-600">{item.quantity}×</span>
                                <span className="truncate max-w-[180px]">{item.name}</span>
                            </span>
                        ))}
                        {remainingCount > 0 && (
                            <span className="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700">
                                +{remainingCount} more
                            </span>
                        )}
                    </div>

                    {/* Date, Order Option & Payment Footer */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                            <ScheduleOutlinedIcon sx={{ fontSize: 14 }} />
                            {formatDateWithTime(order.createdAt)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                            <RestaurantOutlinedIcon sx={{ fontSize: 14 }} />
                            {orderTypeLabel}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                            <PaymentsOutlinedIcon sx={{ fontSize: 14 }} />
                            {paymentModeLabel}
                            {order.paymentMethod === 'cod' && (
                                <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                        order.paymentStatus === 'paid'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                                    }`}
                                >
                                    {order.paymentStatus === 'paid' ? 'Paid' : 'Pending Cash'}
                                </span>
                            )}
                        </span>
                    </div>
                </div>

                {/* Right Actions & Total */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 sm:border-l border-slate-100 sm:pl-5 shrink-0">
                    <div className="hidden sm:block">
                        <ChipCustom status={order.status} />
                    </div>

                    <div className="sm:text-right">
                        <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                            Total Paid
                        </p>
                        <p className="text-lg font-extrabold text-slate-900">
                            {formatInrCurrency(order.totalAmount)}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => handleModalOpen(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-orange-600 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <VisibilityOutlinedIcon sx={{ fontSize: 15 }} />
                        View Details
                    </button>
                </div>
            </div>
        </article>
    );
};

export default OrderCard;
