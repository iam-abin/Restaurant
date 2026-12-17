import React from 'react';
import { Avatar, CircularProgress, MenuItem, Select } from '@mui/material';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import { IRestaurantOrder, OrderStatus } from '../../types';
import { formatDateWithTime } from '../../utils';
import ChipCustom, {
    formatInrCurrency,
    formatOrderTypeLabel,
    formatPaymentModeLabel,
    getOrderStatusMeta,
    getShortOrderId,
} from '../chip/OrderChip';

export const ORDER_TRANSITION_OPTIONS: OrderStatus[] = ['preparing', 'delivered'];
export const NON_UPDATABLE_ORDER_STATUSES: OrderStatus[] = ['pending', 'failed', 'cancelled'];

interface BranchOrderRowProps {
    order: IRestaurantOrder;
    isUpdating: boolean;
    canCollectCash?: boolean;
    onStatusChange: (orderId: string, newStatus: string) => void;
    onViewDetails: (order: IRestaurantOrder) => void;
    onCollectCash?: (order: IRestaurantOrder) => void;
}

const BranchOrderRow: React.FC<BranchOrderRowProps> = ({
    order,
    isUpdating,
    canCollectCash = false,
    onStatusChange,
    onViewDetails,
    onCollectCash,
}) => {
    const items = order.orderedItems ?? [];
    const totalUnits = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
    const leadItem = items[0];
    const isNonUpdatable = NON_UPDATABLE_ORDER_STATUSES.includes(order.status);

    return (
        <tr className="hover:bg-slate-50/70 transition-colors">
            <td className="py-4 px-5">
                <div className="flex items-center gap-3.5">
                    {leadItem?.imageUrl ? (
                        <img
                            src={leadItem.imageUrl}
                            alt={leadItem.name || 'Order item'}
                            className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                        />
                    ) : (
                        <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                            <FastfoodOutlinedIcon fontSize="small" />
                        </div>
                    )}
                    <div className="min-w-0">
                        <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-900">
                                {getShortOrderId(order._id)}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                                {totalUnits} {totalUnits === 1 ? 'item' : 'items'}
                            </span>
                        </div>
                        <p className="text-xs text-slate-700 font-medium truncate max-w-[230px] mt-0.5">
                            {items.map((i) => `${i.quantity}× ${i.name}`).join(', ') || 'No items listed'}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            {formatDateWithTime(order.createdAt)}
                        </p>
                    </div>
                </div>
            </td>

            <td className="py-4 px-5">
                <div className="flex items-center gap-3">
                    <Avatar
                        sx={{
                            width: 34,
                            height: 34,
                            bgcolor: 'rgba(16, 185, 129, 0.16)',
                            color: '#10b981',
                            fontSize: 13,
                            fontWeight: 700,
                        }}
                    >
                        {order.userDetails?.name?.[0]?.toUpperCase() || 'C'}
                    </Avatar>
                    <div className="min-w-0">
                        <p className="font-semibold text-slate-900 text-xs truncate">
                            {order.userDetails?.name || 'Customer'}
                        </p>
                        <p className="text-xs text-slate-500 truncate max-w-[200px]">
                            {order.userDetails?.email}
                        </p>
                        {order.userDetails?.phone && (
                            <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 mt-0.5">
                                <PhoneOutlinedIcon sx={{ fontSize: 12 }} />
                                {order.userDetails.phone}
                            </p>
                        )}
                    </div>
                </div>
            </td>

            <td className="py-4 px-5 whitespace-nowrap">
                <p className="font-extrabold text-slate-900">{formatInrCurrency(order.totalAmount)}</p>
                <p className="text-[11px] text-slate-500">
                    {formatOrderTypeLabel(order.orderType)} &middot;{' '}
                    {formatPaymentModeLabel(order.paymentMethod)}
                </p>
                {order.paymentMethod === 'cod' && (
                    <span
                        className={`inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                            order.paymentStatus === 'paid'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                    >
                        {order.paymentStatus === 'paid' ? 'Cash Paid' : 'Collect at Counter'}
                    </span>
                )}
            </td>

            <td className="py-4 px-5">
                <div className="flex flex-col items-start gap-2 min-w-[165px]">
                    <div className="flex items-center gap-2">
                        <ChipCustom status={order.status} />
                        {isUpdating && <CircularProgress size={14} />}
                    </div>

                    <Select
                        size="small"
                        fullWidth
                        value={order.status}
                        disabled={isNonUpdatable || isUpdating}
                        onChange={(e) => onStatusChange(order._id, e.target.value)}
                        sx={{
                            borderRadius: '10px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            minWidth: 165,
                        }}
                    >
                        {!ORDER_TRANSITION_OPTIONS.includes(order.status) && (
                            <MenuItem value={order.status}>{getOrderStatusMeta(order.status).label}</MenuItem>
                        )}
                        {ORDER_TRANSITION_OPTIONS.map((statusOption) => (
                            <MenuItem key={statusOption} value={statusOption}>
                                {getOrderStatusMeta(statusOption).label}
                            </MenuItem>
                        ))}
                    </Select>
                </div>
            </td>

            <td className="py-4 px-5 text-right whitespace-nowrap">
                <div className="inline-flex items-center justify-end gap-2">
                    {canCollectCash &&
                        onCollectCash &&
                        order.paymentMethod === 'cod' &&
                        order.paymentStatus !== 'paid' &&
                        !isNonUpdatable && (
                            <button
                                type="button"
                                onClick={() => onCollectCash(order)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                                <PaymentsOutlinedIcon sx={{ fontSize: 15 }} />
                                Collect Cash
                            </button>
                        )}
                    <button
                        type="button"
                        onClick={() => onViewDetails(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-emerald-600 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <VisibilityOutlinedIcon sx={{ fontSize: 15 }} />
                        View Details
                    </button>
                </div>
            </td>
        </tr>
    );
};

export default BranchOrderRow;
