import { useState } from 'react';
import {
    Avatar,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    IconButton,
    Tooltip,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import RestaurantOutlinedIcon from '@mui/icons-material/RestaurantOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { checkRole, formatDateWithTime, hotToastMessage } from '../../utils';
import { downloadOrderInvoicePdf } from '../../utils/orderInvoicePdf';
import { IRestaurantOrder, UserRole } from '../../types';
import ChipCustom, {
    formatInrCurrency,
    formatOrderTypeLabel,
    formatPaymentModeLabel,
    getOrderStatusMeta,
    getShortOrderId,
} from '../chip/OrderChip';
import { useAppSelector } from '../../redux/hooks';
import { useConfirmationContext } from '../../context/confirmationContext';

interface IOrderDetailsModalProps {
    modalOpen: boolean;
    handleCloseModal: () => void;
    selectedOrder: IRestaurantOrder;
}

const FULFILLMENT_STEPS = ['Confirmed', 'Preparing', 'Completed'] as const;

const OrderDetailsModal: React.FC<IOrderDetailsModalProps> = ({
    modalOpen,
    handleCloseModal,
    selectedOrder,
}) => {
    const { authData } = useAppSelector((store) => store.authReducer);
    const isUser = checkRole(UserRole.USER, authData?.role);
    const { showConfirmation } = useConfirmationContext();
    const [copied, setCopied] = useState(false);

    const statusMeta = getOrderStatusMeta(selectedOrder?.status);
    const totalUnits =
        selectedOrder?.orderedItems?.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0) ?? 0;

    const handleCopyOrderId = async (): Promise<void> => {
        if (!selectedOrder?._id) return;
        try {
            await navigator.clipboard.writeText(selectedOrder._id);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            hotToastMessage('Could not copy order ID', 'error');
        }
    };

    const handleDownloadInvoiceButton = () => {
        showConfirmation({
            title: 'Download Order Invoice',
            description: `Generate a PDF invoice for order ${getShortOrderId(selectedOrder?._id)}?`,
            onAgree: () => {
                if (selectedOrder) downloadOrderInvoicePdf(selectedOrder);
            },
            closeText: 'Cancel',
            okayText: 'Download PDF',
        });
    };

    return (
        <Dialog
            open={modalOpen}
            onClose={handleCloseModal}
            fullWidth
            maxWidth="md"
            PaperProps={{ sx: { borderRadius: '20px' } }}
        >
            <DialogTitle
                sx={{
                    px: 3,
                    py: 2,
                    borderBottom: 1,
                    borderColor: 'divider',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                }}
            >
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-lg font-extrabold text-slate-900 tracking-tight">
                            Order {getShortOrderId(selectedOrder?._id)}
                        </span>
                        <ChipCustom status={selectedOrder?.status} />
                        <Tooltip title={copied ? 'Copied!' : 'Copy full Order ID'}>
                            <IconButton
                                size="small"
                                onClick={handleCopyOrderId}
                                aria-label="Copy full order ID"
                            >
                                {copied ? (
                                    <CheckOutlinedIcon fontSize="small" color="success" />
                                ) : (
                                    <ContentCopyOutlinedIcon sx={{ fontSize: 15 }} />
                                )}
                            </IconButton>
                        </Tooltip>
                    </div>
                    <p className="text-xs text-slate-500">
                        Placed on {formatDateWithTime(selectedOrder?.createdAt)} · {totalUnits}{' '}
                        {totalUnits === 1 ? 'item' : 'items'}
                    </p>
                </div>

                <IconButton onClick={handleCloseModal} size="small" aria-label="Close order details">
                    <CloseIcon fontSize="small" />
                </IconButton>
            </DialogTitle>

            <DialogContent
                dividers
                sx={{
                    p: { xs: 2, sm: 3 },
                    backgroundColor: (theme) => (theme.palette.mode === 'dark' ? '#0b1120' : '#f8fafc'),
                }}
            >
                <div className="space-y-4">
                    {/* Fulfillment Progress Timeline */}
                    <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm">
                        {statusMeta.stepIndex >= 0 ? (
                            <div className="space-y-3">
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                    Fulfillment Progress
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    {FULFILLMENT_STEPS.map((stepLabel, idx) => {
                                        const isDone = idx <= statusMeta.stepIndex;
                                        const isCurrent = idx === statusMeta.stepIndex;
                                        return (
                                            <div
                                                key={stepLabel}
                                                className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                                                    isDone
                                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                                        : 'bg-slate-50 border-slate-200 text-slate-500'
                                                }`}
                                            >
                                                <div
                                                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                                        isDone
                                                            ? 'bg-emerald-600 text-white'
                                                            : 'bg-slate-200 text-slate-600'
                                                    }`}
                                                >
                                                    {isDone ? (
                                                        <CheckCircleOutlinedIcon sx={{ fontSize: 15 }} />
                                                    ) : (
                                                        idx + 1
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold truncate">{stepLabel}</p>
                                                    <p className="text-[10px] opacity-80">
                                                        {isCurrent
                                                            ? 'Current step'
                                                            : isDone
                                                              ? 'Completed'
                                                              : 'Upcoming'}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-start gap-2.5 text-xs text-slate-600">
                                <InfoOutlinedIcon
                                    fontSize="small"
                                    className="text-amber-600 shrink-0 mt-0.5"
                                />
                                <div>
                                    <p className="font-bold text-slate-800">{statusMeta.label}</p>
                                    <p className="mt-0.5">
                                        {selectedOrder?.status === 'pending'
                                            ? 'Awaiting payment confirmation before kitchen preparation begins.'
                                            : 'This order is no longer active in fulfillment.'}
                                    </p>
                                </div>
                            </div>
                        )}
                    </section>

                    {/* Customer & Branch Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
                            <div className="flex items-center gap-2.5">
                                <Avatar
                                    sx={{
                                        width: 34,
                                        height: 34,
                                        bgcolor: 'rgba(99, 102, 241, 0.16)',
                                        color: '#6366f1',
                                        fontSize: 14,
                                        fontWeight: 700,
                                    }}
                                >
                                    {selectedOrder?.userDetails?.name?.[0]?.toUpperCase() || (
                                        <PersonOutlineOutlinedIcon fontSize="small" />
                                    )}
                                </Avatar>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        Customer &amp; Order Option
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Customer contact, dining option &amp; payment mode
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-2 text-xs text-slate-700 pt-1">
                                <div className="flex items-center gap-2">
                                    <PersonOutlineOutlinedIcon
                                        sx={{ fontSize: 15 }}
                                        className="text-slate-400 shrink-0"
                                    />
                                    <span className="font-semibold text-slate-900">
                                        {selectedOrder?.userDetails?.name || 'Customer'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <EmailOutlinedIcon
                                        sx={{ fontSize: 15 }}
                                        className="text-slate-400 shrink-0"
                                    />
                                    <span className="truncate">
                                        {selectedOrder?.userDetails?.email || 'Not provided'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <PhoneOutlinedIcon
                                        sx={{ fontSize: 15 }}
                                        className="text-slate-400 shrink-0"
                                    />
                                    <span>{selectedOrder?.userDetails?.phone || 'Not provided'}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <RestaurantOutlinedIcon
                                        sx={{ fontSize: 15 }}
                                        className="text-slate-400 shrink-0"
                                    />
                                    <span className="font-semibold text-slate-900">
                                        {formatOrderTypeLabel(selectedOrder?.orderType)}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <PaymentsOutlinedIcon
                                        sx={{ fontSize: 15 }}
                                        className="text-slate-400 shrink-0"
                                    />
                                    <span>
                                        {formatPaymentModeLabel(selectedOrder?.paymentMethod)} &middot;{' '}
                                        <span
                                            className={`font-semibold ${
                                                selectedOrder?.paymentStatus === 'paid' ||
                                                selectedOrder?.paymentMethod !== 'cod'
                                                    ? 'text-emerald-700'
                                                    : 'text-amber-700'
                                            }`}
                                        >
                                            {selectedOrder?.paymentStatus === 'paid'
                                                ? 'Paid'
                                                : selectedOrder?.paymentMethod === 'cod'
                                                  ? 'Pending Cash Collection'
                                                  : selectedOrder?.paymentStatus || 'Paid'}
                                        </span>
                                    </span>
                                </div>
                                {selectedOrder?.cashPayerContact && (
                                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                                        <span>Collected contact:</span>
                                        <span className="font-semibold text-slate-700">
                                            {selectedOrder.cashPayerContact}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </section>

                        <section className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm space-y-3">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                                    <StorefrontOutlinedIcon fontSize="small" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900">
                                        {isUser ? 'Restaurant Branch' : 'Order Reference'}
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        {isUser
                                            ? 'Preparing and fulfilling your order'
                                            : 'Full order metadata & branch contact'}
                                    </p>
                                </div>
                            </div>

                            <div className="space-y-2 text-xs text-slate-700 pt-1">
                                <div className="flex items-center gap-2">
                                    <StorefrontOutlinedIcon
                                        sx={{ fontSize: 15 }}
                                        className="text-slate-400 shrink-0"
                                    />
                                    <span className="font-semibold text-slate-900">
                                        {selectedOrder?.restaurantDetails?.name || 'Restro Branch'}
                                    </span>
                                </div>
                                {selectedOrder?.restaurantDetails?.email && (
                                    <div className="flex items-center gap-2">
                                        <EmailOutlinedIcon
                                            sx={{ fontSize: 15 }}
                                            className="text-slate-400 shrink-0"
                                        />
                                        <span className="truncate">
                                            {selectedOrder.restaurantDetails.email}
                                        </span>
                                    </div>
                                )}
                                {selectedOrder?.restaurantDetails?.phone && (
                                    <div className="flex items-center gap-2">
                                        <PhoneOutlinedIcon
                                            sx={{ fontSize: 15 }}
                                            className="text-slate-400 shrink-0"
                                        />
                                        <span>{selectedOrder.restaurantDetails.phone}</span>
                                    </div>
                                )}
                                <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-500">
                                    <ReceiptLongOutlinedIcon
                                        sx={{ fontSize: 14 }}
                                        className="text-slate-400 shrink-0"
                                    />
                                    <span className="font-mono truncate">{selectedOrder?._id}</span>
                                </div>
                            </div>
                        </section>
                    </div>

                    {/* Itemized Receipt List */}
                    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <FastfoodOutlinedIcon sx={{ fontSize: 17 }} className="text-indigo-600" />
                                <h3 className="text-sm font-bold text-slate-900">
                                    Ordered Items ({totalUnits})
                                </h3>
                            </div>
                            <span className="text-xs font-semibold text-slate-500">
                                {selectedOrder?.orderedItems?.length ?? 0} line{' '}
                                {(selectedOrder?.orderedItems?.length ?? 0) === 1 ? 'item' : 'items'}
                            </span>
                        </div>

                        <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                            {selectedOrder?.orderedItems?.map((item, index) => {
                                const lineTotal = (Number(item.price) || 0) * (Number(item.quantity) || 0);
                                return (
                                    <div
                                        key={`${item.name}-${index}`}
                                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            {item.imageUrl ? (
                                                <img
                                                    src={item.imageUrl}
                                                    alt={item.name}
                                                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                                                />
                                            ) : (
                                                <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                                                    <FastfoodOutlinedIcon fontSize="small" />
                                                </div>
                                            )}
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-slate-900 truncate">
                                                    {item.name}
                                                </p>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    {formatInrCurrency(item.price)} × {item.quantity}
                                                </p>
                                            </div>
                                        </div>

                                        <span className="text-sm font-bold text-slate-900 shrink-0">
                                            {formatInrCurrency(lineTotal)}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="px-4 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                            <div>
                                <p className="text-xs font-semibold text-slate-500">Total Amount</p>
                                <p className="text-[11px] text-slate-400">Inclusive of ordered quantities</p>
                            </div>
                            <span className="text-xl font-extrabold text-slate-900">
                                {formatInrCurrency(selectedOrder?.totalAmount)}
                            </span>
                        </div>
                    </section>
                </div>
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 2, justifyContent: isUser ? 'space-between' : 'flex-end' }}>
                {isUser && (
                    <Button
                        variant="outlined"
                        startIcon={<DownloadOutlinedIcon fontSize="small" />}
                        onClick={handleDownloadInvoiceButton}
                        sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '10px' }}
                    >
                        Download Invoice PDF
                    </Button>
                )}
                <Button
                    variant="contained"
                    onClick={handleCloseModal}
                    sx={{
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '10px',
                        backgroundColor: (theme) => (theme.palette.mode === 'dark' ? '#334155' : '#0f172a'),
                        '&:hover': {
                            backgroundColor: (theme) =>
                                theme.palette.mode === 'dark' ? '#475569' : '#1e293b',
                        },
                    }}
                >
                    Close
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default OrderDetailsModal;
