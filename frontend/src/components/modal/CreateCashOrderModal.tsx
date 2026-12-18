import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CircularProgress, Dialog } from '@mui/material';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import RemoveOutlinedIcon from '@mui/icons-material/RemoveOutlined';
import SearchIcon from '@mui/icons-material/Search';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import RestaurantOutlinedIcon from '@mui/icons-material/RestaurantOutlined';

import { createCashOrderApi, getMenuApi } from '../../api/apiMethods';
import { IMenu, IRestaurantOrder, Menu, OrderType } from '../../types';
import { generateIdempotencyKey, hotToastMessage } from '../../utils';
import { formatInrCurrency } from '../chip/OrderChip';

interface CreateCashOrderModalProps {
    isOpen: boolean;
    onClose: () => void;
    restaurantId: string;
    restaurantName?: string;
    onOrderCreated: (order: IRestaurantOrder) => void;
}

const getMenuUnitPrice = (item: IMenu): number =>
    item.salePrice !== undefined && item.salePrice !== null ? item.salePrice : item.price;

const CreateCashOrderModal: React.FC<CreateCashOrderModalProps> = ({
    isOpen,
    onClose,
    restaurantId,
    restaurantName,
    onOrderCreated,
}) => {
    const [customerName, setCustomerName] = useState<string>('');
    const [customerEmail, setCustomerEmail] = useState<string>('');
    const [customerPhone, setCustomerPhone] = useState<string>('');
    const [orderType, setOrderType] = useState<OrderType>('take_home');
    const [menuItems, setMenuItems] = useState<IMenu[]>([]);
    const [menuSearch, setMenuSearch] = useState<string>('');
    const [quantities, setQuantities] = useState<Record<string, number>>({});
    const [loadingMenu, setLoadingMenu] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<boolean>(false);
    const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());

    useEffect(() => {
        idempotencyKeyRef.current = generateIdempotencyKey();
    }, [isOpen, restaurantId, customerName, customerEmail, customerPhone, orderType, quantities]);

    useEffect(() => {
        if (!isOpen || !restaurantId) return;
        let cancelled = false;

        const fetchBranchMenus = async (): Promise<void> => {
            setLoadingMenu(true);
            try {
                const res = await getMenuApi(restaurantId, 1, 100);
                const list = ((res?.data as Menu | undefined)?.menu ?? []).filter(
                    (item) => !item.isClosed && !item.globalDisabled,
                );
                if (!cancelled) setMenuItems(list);
            } catch (error) {
                if (!cancelled) {
                    hotToastMessage((error as Error).message || 'Failed to load branch menu', 'error');
                }
            } finally {
                if (!cancelled) setLoadingMenu(false);
            }
        };

        void fetchBranchMenus();
        return () => {
            cancelled = true;
        };
    }, [isOpen, restaurantId]);

    const handleResetAndClose = (): void => {
        setCustomerName('');
        setCustomerEmail('');
        setCustomerPhone('');
        setOrderType('take_home');
        setMenuSearch('');
        setQuantities({});
        onClose();
    };

    const filteredMenus = useMemo(() => {
        const q = menuSearch.trim().toLowerCase();
        if (!q) return menuItems;
        return menuItems.filter(
            (item) => item.name.toLowerCase().includes(q) || item.description?.toLowerCase().includes(q),
        );
    }, [menuItems, menuSearch]);

    const selectedSummary = useMemo(() => {
        let totalUnits = 0;
        let totalPaise = 0;
        const selectedItems: { menuItemId: string; quantity: number }[] = [];

        menuItems.forEach((item) => {
            const id = item._id;
            const qty = id ? quantities[id] || 0 : 0;
            if (id && qty > 0) {
                totalUnits += qty;
                totalPaise += Math.round(getMenuUnitPrice(item) * 100) * qty;
                selectedItems.push({ menuItemId: id, quantity: qty });
            }
        });

        return {
            totalUnits,
            totalAmount: Number((totalPaise / 100).toFixed(2)),
            selectedItems,
        };
    }, [menuItems, quantities]);

    const adjustQuantity = (menuItemId: string, delta: number): void => {
        setQuantities((prev) => {
            const next = Math.max(0, Math.min(50, (prev[menuItemId] || 0) + delta));
            if (next === 0) {
                const updated = { ...prev };
                delete updated[menuItemId];
                return updated;
            }
            return { ...prev, [menuItemId]: next };
        });
    };

    const handleCreateOrder = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        const trimmedName = customerName.trim();
        const trimmedEmail = customerEmail.trim();
        const trimmedPhone = customerPhone.trim();

        if (trimmedName.length < 2) {
            hotToastMessage('Please enter customer name (at least 2 characters)', 'error');
            return;
        }
        if (!trimmedEmail && !trimmedPhone) {
            hotToastMessage('Please enter customer email ID or mobile number', 'error');
            return;
        }
        if (selectedSummary.selectedItems.length === 0) {
            hotToastMessage('Select at least one menu item for the order', 'error');
            return;
        }

        setSubmitting(true);
        try {
            const res = await createCashOrderApi(
                restaurantId,
                {
                    customerName: trimmedName,
                    ...(trimmedEmail ? { customerEmail: trimmedEmail } : {}),
                    ...(trimmedPhone ? { customerPhone: trimmedPhone } : {}),
                    orderType,
                    items: selectedSummary.selectedItems,
                },
                idempotencyKeyRef.current,
            );
            hotToastMessage(res.message || 'Cash order created successfully', 'success');
            if (res.data) {
                onOrderCreated(res.data);
            }
            handleResetAndClose();
        } catch (error) {
            hotToastMessage((error as Error).message || 'Unable to create cash order', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog
            open={isOpen}
            onClose={handleResetAndClose}
            fullWidth
            maxWidth="md"
            PaperProps={{
                sx: {
                    borderRadius: '18px',
                    overflow: 'hidden',
                },
            }}
        >
            <form onSubmit={(e) => void handleCreateOrder(e)} className="bg-white">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                            <PaymentsOutlinedIcon fontSize="small" />
                        </div>
                        <div>
                            <h2 className="text-base font-extrabold text-slate-900">Create Cash Order</h2>
                            <p className="text-xs text-slate-500">
                                {restaurantName
                                    ? `Record counter cash received and place an order for ${restaurantName}.`
                                    : 'Enter customer details, select dishes, and record counter cash collected.'}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleResetAndClose}
                        aria-label="Close modal"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                        <CloseOutlinedIcon fontSize="small" />
                    </button>
                </div>

                <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
                    {/* Customer Details */}
                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                Customer Details
                            </h3>
                            <span className="text-[11px] text-slate-500">
                                Name is required along with email ID or mobile number
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Name <span className="text-rose-500">*</span>
                                </label>
                                <div className="relative">
                                    <PersonOutlineOutlinedIcon
                                        fontSize="small"
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                    />
                                    <input
                                        type="text"
                                        value={customerName}
                                        onChange={(e) => setCustomerName(e.target.value)}
                                        placeholder="Customer full name"
                                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Email ID
                                </label>
                                <div className="relative">
                                    <EmailOutlinedIcon
                                        fontSize="small"
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                    />
                                    <input
                                        type="email"
                                        value={customerEmail}
                                        onChange={(e) => setCustomerEmail(e.target.value)}
                                        placeholder="customer@email.com"
                                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                                    />
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    Receipt will be emailed if provided.
                                </p>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Mobile Number
                                </label>
                                <div className="relative">
                                    <PhoneOutlinedIcon
                                        fontSize="small"
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                    />
                                    <input
                                        type="tel"
                                        value={customerPhone}
                                        onChange={(e) => setCustomerPhone(e.target.value)}
                                        placeholder="9876543210"
                                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Order Type */}
                    <div className="space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                            Order Type
                        </h3>
                        <div className="grid grid-cols-2 gap-3">
                            {(
                                [
                                    {
                                        key: 'take_home',
                                        label: 'Take-Home',
                                        hint: 'Packed for counter pickup',
                                        icon: <ShoppingBagOutlinedIcon fontSize="small" />,
                                    },
                                    {
                                        key: 'dine_in',
                                        label: 'Dine-In',
                                        hint: 'Served at branch table',
                                        icon: <RestaurantOutlinedIcon fontSize="small" />,
                                    },
                                ] as const
                            ).map((option) => {
                                const selected = orderType === option.key;
                                return (
                                    <button
                                        key={option.key}
                                        type="button"
                                        onClick={() => setOrderType(option.key)}
                                        className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                            selected
                                                ? 'border-emerald-600 bg-emerald-50/70'
                                                : 'border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                        <span
                                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                                selected
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-slate-100 text-slate-500'
                                            }`}
                                        >
                                            {option.icon}
                                        </span>
                                        <div>
                                            <p className="text-xs font-bold text-slate-900">{option.label}</p>
                                            <p className="text-[11px] text-slate-500">{option.hint}</p>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Menu Items Selection */}
                    <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                Select Menu Items
                            </h3>
                            <div className="relative w-full sm:w-64">
                                <SearchIcon
                                    fontSize="small"
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                />
                                <input
                                    type="text"
                                    value={menuSearch}
                                    onChange={(e) => setMenuSearch(e.target.value)}
                                    placeholder="Search dishes..."
                                    className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                                />
                            </div>
                        </div>

                        {loadingMenu ? (
                            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                                <CircularProgress size={18} />
                                Loading branch menu...
                            </div>
                        ) : filteredMenus.length === 0 ? (
                            <div className="py-8 text-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                                No available menu items found.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                                {filteredMenus.map((item) => {
                                    const id = item._id || '';
                                    const qty = id ? quantities[id] || 0 : 0;
                                    const unitPrice = getMenuUnitPrice(item);

                                    return (
                                        <div
                                            key={id}
                                            className={`flex items-center justify-between gap-3 p-2.5 rounded-xl border transition-colors ${
                                                qty > 0
                                                    ? 'border-emerald-500 bg-emerald-50/40'
                                                    : 'border-slate-200 bg-slate-50/40'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <img
                                                    src={item.imageUrl}
                                                    alt={item.name}
                                                    className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-slate-900 truncate">
                                                        {item.name}
                                                    </p>
                                                    <p className="text-xs font-extrabold text-emerald-700">
                                                        {formatInrCurrency(unitPrice)}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => id && adjustQuantity(id, -1)}
                                                    disabled={qty === 0}
                                                    className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center text-slate-700 cursor-pointer"
                                                >
                                                    <RemoveOutlinedIcon sx={{ fontSize: 15 }} />
                                                </button>
                                                <span className="w-6 text-center text-xs font-bold text-slate-900">
                                                    {qty}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => id && adjustQuantity(id, 1)}
                                                    className="w-7 h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
                                                >
                                                    <AddOutlinedIcon sx={{ fontSize: 15 }} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer Summary & Submit */}
                <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <p className="text-xs text-slate-500">
                            Cash Payment &middot;{' '}
                            <span className="font-semibold text-slate-700">
                                {selectedSummary.totalUnits} item
                                {selectedSummary.totalUnits === 1 ? '' : 's'}
                            </span>
                        </p>
                        <p className="text-lg font-extrabold text-slate-900">
                            Total Cash: {formatInrCurrency(selectedSummary.totalAmount)}
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5 self-end sm:self-auto">
                        <button
                            type="button"
                            onClick={handleResetAndClose}
                            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={submitting || selectedSummary.selectedItems.length === 0}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                            {submitting ? (
                                <CircularProgress size={14} sx={{ color: '#fff' }} />
                            ) : (
                                <PaymentsOutlinedIcon sx={{ fontSize: 16 }} />
                            )}
                            {submitting ? 'Creating Order...' : 'Collect Cash & Create Order'}
                        </button>
                    </div>
                </div>
            </form>
        </Dialog>
    );
};

export default CreateCashOrderModal;
