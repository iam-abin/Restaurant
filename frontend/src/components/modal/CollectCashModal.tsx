import React, { FormEvent, useEffect, useState } from 'react';
import { CircularProgress, Dialog, Fade, IconButton } from '@mui/material';
import { TransitionProps } from '@mui/material/transitions';
import CloseIcon from '@mui/icons-material/Close';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import { collectCashPaymentApi, getPendingCashOrdersApi } from '../../api/apiMethods/order';
import { IPendingCashOrder, IRestaurantOrder } from '../../types';
import { formatDateWithTime, hotToastMessage } from '../../utils';
import { formatInrCurrency, formatOrderTypeLabel, getShortOrderId } from '../chip/OrderChip';

const Transition = React.forwardRef(function Transition(
    props: TransitionProps & { children: React.ReactElement },
    ref: React.Ref<unknown>,
) {
    return <Fade ref={ref} {...props} />;
});

interface CollectCashModalProps {
    isOpen: boolean;
    onClose: () => void;
    restaurantId: string;
    initialOrder?: IRestaurantOrder | null;
    onCollected: (payload: { orderId: string; paidAt: string; cashPayerContact: string }) => void;
}

const CollectCashModal: React.FC<CollectCashModalProps> = ({
    isOpen,
    onClose,
    restaurantId,
    initialOrder,
    onCollected,
}) => {
    const [searchContact, setSearchContact] = useState<string>('');
    const [customerContact, setCustomerContact] = useState<string>('');
    const [searching, setSearching] = useState<boolean>(false);
    const [hasSearched, setHasSearched] = useState<boolean>(false);
    const [matchedOrders, setMatchedOrders] = useState<IPendingCashOrder[]>([]);
    const [selectedOrderId, setSelectedOrderId] = useState<string>('');
    const [submitting, setSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (!isOpen) return;
        setSearchContact('');
        setCustomerContact('');
        setMatchedOrders([]);
        setHasSearched(false);
        setSelectedOrderId(initialOrder?._id || '');
    }, [isOpen, initialOrder]);

    const handleFindPendingOrders = async (e: FormEvent): Promise<void> => {
        e.preventDefault();
        const trimmed = searchContact.trim();
        if (!trimmed) {
            hotToastMessage('Enter customer email ID or mobile number', 'error');
            return;
        }
        setSearching(true);
        try {
            const res = await getPendingCashOrdersApi(restaurantId, trimmed);
            const orders = res.data ?? [];
            setMatchedOrders(orders);
            setHasSearched(true);
            setSelectedOrderId(orders[0]?._id || '');
            setCustomerContact(trimmed);
            if (orders.length === 0) {
                hotToastMessage('No unpaid cash orders found for this customer', 'error');
            }
        } catch (err: unknown) {
            hotToastMessage((err as Error).message || 'Failed to look up pending cash orders', 'error');
        } finally {
            setSearching(false);
        }
    };

    const targetOrderId = initialOrder?._id || selectedOrderId;
    const selectedLookupOrder = matchedOrders.find((o) => o._id === selectedOrderId);
    const targetAmount = initialOrder?.totalAmount ?? selectedLookupOrder?.totalAmount ?? 0;

    const handleConfirmCollect = async (e: FormEvent): Promise<void> => {
        e.preventDefault();
        const contactToSubmit = customerContact.trim();
        if (!targetOrderId) {
            hotToastMessage('Select an unpaid cash order first', 'error');
            return;
        }
        if (!contactToSubmit) {
            hotToastMessage('Customer email ID or mobile number is required', 'error');
            return;
        }

        setSubmitting(true);
        try {
            const res = await collectCashPaymentApi(targetOrderId, contactToSubmit);
            hotToastMessage(res.message || 'Cash payment recorded successfully', 'success');
            onCollected({
                orderId: targetOrderId,
                paidAt: new Date().toISOString(),
                cashPayerContact: contactToSubmit,
            });
            onClose();
        } catch (err: unknown) {
            hotToastMessage((err as Error).message || 'Unable to record cash payment', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog
            open={isOpen}
            TransitionComponent={Transition}
            transitionDuration={160}
            onClose={() => !submitting && !searching && onClose()}
            PaperProps={{
                sx: {
                    width: '100%',
                    maxWidth: '520px',
                    borderRadius: '20px',
                    border: '1px solid',
                    borderColor: 'divider',
                    overflow: 'hidden',
                    m: 2,
                },
            }}
        >
            <div className="p-6 space-y-5">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                            <PaymentsOutlinedIcon fontSize="small" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-slate-900">Collect Cash Payment</h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Verify customer email ID or mobile phone and record cash received at the
                                counter.
                            </p>
                        </div>
                    </div>
                    <IconButton
                        size="small"
                        onClick={onClose}
                        disabled={submitting || searching}
                        aria-label="Close"
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </div>

                {/* Mode A: Lookup Customer by Email or Mobile */}
                {!initialOrder && (
                    <form onSubmit={handleFindPendingOrders} className="space-y-2.5">
                        <label
                            htmlFor="cash-lookup-contact"
                            className="block text-xs font-semibold text-slate-700"
                        >
                            Find Customer&apos;s Unpaid Cash Order (Email ID or Mobile Phone)
                        </label>
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <SearchOutlinedIcon
                                    className="absolute left-3 top-2.5 text-slate-400"
                                    sx={{ fontSize: 18 }}
                                />
                                <input
                                    id="cash-lookup-contact"
                                    type="text"
                                    value={searchContact}
                                    onChange={(e) => setSearchContact(e.target.value)}
                                    placeholder="e.g. customer@email.com or 9876543210"
                                    className="w-full h-10 pl-9 pr-3 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-emerald-600"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={searching}
                                className="px-4 h-10 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60 cursor-pointer transition-colors"
                            >
                                {searching && <CircularProgress size={14} color="inherit" />}
                                <span>{searching ? 'Finding...' : 'Find'}</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* Lookup Results List */}
                {!initialOrder && hasSearched && matchedOrders.length > 0 && (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {matchedOrders.map((order) => {
                            const isSelected = selectedOrderId === order._id;
                            return (
                                <button
                                    key={order._id}
                                    type="button"
                                    onClick={() => setSelectedOrderId(order._id)}
                                    className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                                        isSelected
                                            ? 'border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                                            : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs font-bold text-slate-900">
                                                {getShortOrderId(order._id)}
                                            </span>
                                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                                                {formatOrderTypeLabel(order.orderType)}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-700 font-medium truncate mt-0.5">
                                            {order.customer.name} ·{' '}
                                            {order.customer.email || order.customer.phone}
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            {formatDateWithTime(order.createdAt)} · {order.items.length}{' '}
                                            item(s)
                                        </p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className="text-sm font-extrabold text-slate-900">
                                            {formatInrCurrency(order.totalAmount)}
                                        </p>
                                        {isSelected && (
                                            <CheckCircleOutlinedIcon
                                                className="text-emerald-600 mt-0.5"
                                                sx={{ fontSize: 16 }}
                                            />
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                )}

                {/* Targeted Order Summary Card */}
                {initialOrder && (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-slate-900">
                                Order {getShortOrderId(initialOrder._id)}
                            </span>
                            <span className="font-extrabold text-base text-slate-900">
                                {formatInrCurrency(initialOrder.totalAmount)}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                            <span>{initialOrder.userDetails?.name || 'Customer'}</span>
                            <span>{formatOrderTypeLabel(initialOrder.orderType)}</span>
                        </div>
                    </div>
                )}

                {/* Verification Contact & Submit */}
                {(initialOrder || selectedOrderId) && (
                    <form onSubmit={handleConfirmCollect} className="space-y-4">
                        <div>
                            <label
                                htmlFor="cash-payer-contact"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Customer Email ID or Mobile Phone <span className="text-rose-500">*</span>
                            </label>
                            <input
                                id="cash-payer-contact"
                                type="text"
                                required
                                value={customerContact}
                                onChange={(e) => setCustomerContact(e.target.value)}
                                placeholder="Enter customer email ID or 10-digit mobile number"
                                className="w-full h-10 px-3.5 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-emerald-600"
                            />
                            <p className="text-[11px] text-slate-500 mt-1">
                                Recorded on the order receipt for audit &amp; cash reconciliation.
                            </p>
                        </div>

                        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={onClose}
                                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting || !customerContact.trim()}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-sm disabled:opacity-60 cursor-pointer transition-colors"
                            >
                                {submitting && <CircularProgress size={14} color="inherit" />}
                                <span>Collect {formatInrCurrency(targetAmount)} Cash</span>
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </Dialog>
    );
};

export default CollectCashModal;
