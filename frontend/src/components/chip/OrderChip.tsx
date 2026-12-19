import React from 'react';
import { OrderStatus, OrderType, PaymentMethodType } from '../../types';

export interface OrderStatusMeta {
    label: string;
    badgeClass: string;
    dotClass: string;
    stepIndex: number;
}

export const ORDER_STATUS_META: Record<OrderStatus, OrderStatusMeta> = {
    pending: {
        label: 'Pending Payment',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
        dotClass: 'bg-slate-400',
        stepIndex: -1,
    },
    confirmed: {
        label: 'Confirmed',
        badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        dotClass: 'bg-emerald-500',
        stepIndex: 0,
    },
    preparing: {
        label: 'Preparing',
        badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        dotClass: 'bg-indigo-500',
        stepIndex: 1,
    },
    delivered: {
        label: 'Completed',
        badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
        dotClass: 'bg-sky-500',
        stepIndex: 2,
    },
    failed: {
        label: 'Payment Failed',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        dotClass: 'bg-rose-500',
        stepIndex: -1,
    },
    cancelled: {
        label: 'Cancelled',
        badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
        dotClass: 'bg-rose-400',
        stepIndex: -1,
    },
};

export const getOrderStatusMeta = (status?: OrderStatus): OrderStatusMeta => {
    if (!status || !(status in ORDER_STATUS_META)) {
        return {
            label: 'Unknown Status',
            badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
            dotClass: 'bg-slate-400',
            stepIndex: -1,
        };
    }
    return ORDER_STATUS_META[status];
};

export const getShortOrderId = (orderId?: string): string => {
    if (!orderId) return '#—';
    return `#${orderId.slice(-8).toUpperCase()}`;
};

export const formatInrCurrency = (amount?: number): string => {
    const safe = typeof amount === 'number' && !Number.isNaN(amount) ? amount : 0;
    return `₹${safe.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

export const formatOrderTypeLabel = (orderType?: OrderType): string =>
    orderType === 'dine_in' ? 'Dine-In' : 'Take-Home';

export const formatPaymentModeLabel = (paymentMethod?: PaymentMethodType): string =>
    paymentMethod === 'cod' ? 'Cash' : 'Online (Stripe)';

const ChipCustom: React.FC<{ status: OrderStatus }> = ({ status }) => {
    const meta = getOrderStatusMeta(status);

    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${meta.badgeClass}`}
        >
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`} />
            {meta.label}
        </span>
    );
};

export default ChipCustom;
