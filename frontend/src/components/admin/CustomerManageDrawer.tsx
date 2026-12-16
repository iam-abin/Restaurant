import React, { useCallback, useEffect, useState } from 'react';
import {
    Avatar,
    Button,
    Chip,
    Drawer,
    FormControl,
    IconButton,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    Tab,
    Tabs,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import { blockUnblockUserApi, getCustomerOrdersAdminApi } from '../../api/apiMethods';
import { IBranchListItem, ICustomerAdminItem, ICustomerAdminOrderItem, IUser, UserRole } from '../../types';
import { checkRole, hotToastMessage } from '../../utils';
import { useAppSelector } from '../../redux/hooks';
import { useConfirmationContext } from '../../context/confirmationContext';
import CustomerProfileFormTab from './CustomerProfileFormTab';
import TableRowsSkeleton from '../shimmer/TableRowsSkeleton';
import ActiveSessionsModal from '../modal/ActiveSessionsModal';

interface ICustomerManageDrawerProps {
    open: boolean;
    customer: ICustomerAdminItem | null;
    branches: IBranchListItem[];
    initialBranchFilter?: string;
    onClose: () => void;
    onCustomerUpdated: () => void;
}

const getOrderStatusColor = (
    status: string,
): 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' => {
    const normalized = status.toLowerCase();
    if (normalized === 'delivered') return 'success';
    if (normalized === 'preparing' || normalized === 'confirmed') return 'info';
    if (normalized === 'out for delivery' || normalized === 'out_for_delivery') return 'warning';
    return 'default';
};

const CustomerManageDrawer: React.FC<ICustomerManageDrawerProps> = ({
    open,
    customer,
    branches,
    initialBranchFilter = '',
    onClose,
    onCustomerUpdated,
}) => {
    const { showConfirmation } = useConfirmationContext();
    const authUser = useAppSelector((store) => store.authReducer.authData);
    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, authUser?.role);
    const [activeTab, setActiveTab] = useState<number>(0);
    const [sessionsOpen, setSessionsOpen] = useState<boolean>(false);
    const [currentCustomer, setCurrentCustomer] = useState<ICustomerAdminItem | null>(customer);

    const [orders, setOrders] = useState<ICustomerAdminOrderItem[]>([]);
    const [isLoadingOrders, setIsLoadingOrders] = useState<boolean>(false);
    const [branchFilter, setBranchFilter] = useState<string>(initialBranchFilter);
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(5);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalOrdersCount, setTotalOrdersCount] = useState<number>(0);

    useEffect(() => {
        if (!open || !customer) return;
        setCurrentCustomer(customer);
        setActiveTab(0);
        setBranchFilter(initialBranchFilter || '');
        setPage(1);
    }, [open, customer, initialBranchFilter]);

    const fetchOrders = useCallback(async () => {
        if (!open || !customer?._id) return;
        setIsLoadingOrders(true);
        try {
            const res = await getCustomerOrdersAdminApi(customer._id, {
                page,
                limit,
                branchId: branchFilter || undefined,
            });
            if (res.data) {
                setOrders(res.data.orders ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
                setTotalOrdersCount(res.data.totalCount ?? 0);
                if (res.data.customer) {
                    setCurrentCustomer(res.data.customer);
                }
            }
        } catch {
            setOrders([]);
            setTotalOrdersCount(0);
        } finally {
            setIsLoadingOrders(false);
        }
    }, [open, customer?._id, page, limit, branchFilter]);

    useEffect(() => {
        fetchOrders();
    }, [fetchOrders]);

    const handleToggleBlock = (): void => {
        if (!currentCustomer) return;
        showConfirmation({
            title: `${currentCustomer.isBlocked ? 'Unblock' : 'Block'} ${currentCustomer.name}?`,
            description: currentCustomer.isBlocked
                ? 'Customer will regain ordering and login access.'
                : 'Blocked customers cannot sign in or place orders.',
            okayText: currentCustomer.isBlocked ? 'Unblock' : 'Block',
            closeText: 'Cancel',
            onAgree: async () => {
                try {
                    const res = await blockUnblockUserApi(currentCustomer._id);
                    const updated = res?.data as IUser | undefined;
                    setCurrentCustomer((prev) =>
                        prev ? { ...prev, isBlocked: updated?.isBlocked ?? !prev.isBlocked } : prev,
                    );
                    hotToastMessage(res?.message || 'Customer status updated', 'success');
                    onCustomerUpdated();
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to update status', 'error');
                }
            },
        });
    };

    const startItem = totalOrdersCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalOrdersCount);

    return (
        <>
            <Drawer
                anchor="right"
                open={open}
                onClose={onClose}
                PaperProps={{
                    sx: {
                        width: { xs: '100%', sm: 660, lg: 780 },
                        backgroundColor: (theme) => (theme.palette.mode === 'dark' ? '#0b1120' : '#f8fafc'),
                    },
                }}
            >
                {currentCustomer && (
                    <div className="flex flex-col h-full">
                        {/* Customer Header Banner */}
                        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 border-b border-slate-800">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex items-center gap-4 min-w-0">
                                    <Avatar
                                        src={currentCustomer.imageUrl || undefined}
                                        sx={{
                                            width: 56,
                                            height: 56,
                                            bgcolor: '#4f46e5',
                                            fontWeight: 700,
                                            fontSize: '1.25rem',
                                        }}
                                    >
                                        {currentCustomer.name?.[0]?.toUpperCase() || 'C'}
                                    </Avatar>
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="text-xl font-bold truncate">
                                                {currentCustomer.name}
                                            </h2>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                                    currentCustomer.isBlocked
                                                        ? 'bg-rose-500/20 text-rose-200 border-rose-400/30'
                                                        : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                                                }`}
                                            >
                                                {currentCustomer.isBlocked ? 'Blocked' : 'Active'}
                                            </span>
                                            {currentCustomer.isVerified && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                                                    <VerifiedOutlinedIcon sx={{ fontSize: 13 }} />
                                                    Verified
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-slate-300 mt-1 truncate">
                                            {currentCustomer.email}
                                            {currentCustomer.phone ? ` • ${currentCustomer.phone}` : ''}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    {isSuperAdmin && (
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            startIcon={<DevicesOutlinedIcon sx={{ fontSize: 16 }} />}
                                            onClick={() => setSessionsOpen(true)}
                                            sx={{
                                                textTransform: 'none',
                                                borderRadius: '10px',
                                                fontWeight: 600,
                                                color: '#f8fafc',
                                                borderColor: 'rgba(255,255,255,0.35)',
                                                '&:hover': {
                                                    borderColor: '#ffffff',
                                                    backgroundColor: 'rgba(255,255,255,0.1)',
                                                },
                                            }}
                                        >
                                            Sessions
                                        </Button>
                                    )}
                                    <Button
                                        size="small"
                                        variant="contained"
                                        color={currentCustomer.isBlocked ? 'success' : 'error'}
                                        onClick={handleToggleBlock}
                                        sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600 }}
                                    >
                                        {currentCustomer.isBlocked ? 'Unblock' : 'Block'}
                                    </Button>
                                    <IconButton
                                        onClick={onClose}
                                        size="small"
                                        sx={{
                                            color: '#cbd5e1',
                                            '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' },
                                        }}
                                        aria-label="Close customer drawer"
                                    >
                                        <CloseIcon fontSize="small" />
                                    </IconButton>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-3 mt-5">
                                <div className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                                    <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                        Total Orders
                                    </p>
                                    <p className="text-xl font-bold mt-0.5">{currentCustomer.totalOrders}</p>
                                </div>
                                <div className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                                    <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                        Lifetime Spend
                                    </p>
                                    <p className="text-xl font-bold mt-0.5">
                                        &#8377;{(currentCustomer.totalSpent ?? 0).toLocaleString('en-IN')}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                                    <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                        Branches Ordered
                                    </p>
                                    <p className="text-xl font-bold mt-0.5">
                                        {currentCustomer.branches?.length ?? 0}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Drawer Body */}
                        <div className="p-5 sm:p-6 space-y-4 flex-1 overflow-y-auto">
                            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-3">
                                <Tabs
                                    value={activeTab}
                                    onChange={(_e, next: number) => setActiveTab(next)}
                                    sx={{
                                        '& .MuiTab-root': {
                                            textTransform: 'none',
                                            fontWeight: 600,
                                            minHeight: 48,
                                        },
                                    }}
                                >
                                    <Tab
                                        icon={<ReceiptLongOutlinedIcon fontSize="small" />}
                                        iconPosition="start"
                                        label="Orders by Branch"
                                    />
                                    <Tab
                                        icon={<ManageAccountsOutlinedIcon fontSize="small" />}
                                        iconPosition="start"
                                        label="Edit Customer Profile"
                                    />
                                </Tabs>
                            </div>

                            {activeTab === 0 && (
                                <div className="space-y-4">
                                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <FormControl size="small" className="flex-1">
                                            <InputLabel id="customer-drawer-branch-label">
                                                Filter by Branch
                                            </InputLabel>
                                            <Select
                                                labelId="customer-drawer-branch-label"
                                                value={branchFilter}
                                                label="Filter by Branch"
                                                onChange={(e) => {
                                                    setBranchFilter(e.target.value);
                                                    setPage(1);
                                                }}
                                            >
                                                <MenuItem value="">All Branches</MenuItem>
                                                {branches.map((branch) => (
                                                    <MenuItem key={branch._id} value={branch._id}>
                                                        {branch.name}
                                                        {branch.addressId?.city
                                                            ? ` — ${branch.addressId.city}`
                                                            : ''}
                                                    </MenuItem>
                                                ))}
                                            </Select>
                                        </FormControl>

                                        <FormControl size="small" sx={{ minWidth: 120 }}>
                                            <InputLabel id="customer-orders-limit-label">Per Page</InputLabel>
                                            <Select
                                                labelId="customer-orders-limit-label"
                                                value={limit}
                                                label="Per Page"
                                                onChange={(e) => {
                                                    setLimit(Number(e.target.value));
                                                    setPage(1);
                                                }}
                                            >
                                                <MenuItem value={5}>5 rows</MenuItem>
                                                <MenuItem value={10}>10 rows</MenuItem>
                                                <MenuItem value={20}>20 rows</MenuItem>
                                            </Select>
                                        </FormControl>
                                    </div>

                                    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                                        {isLoadingOrders ? (
                                            <TableRowsSkeleton
                                                compact
                                                rows={Math.min(limit, 5)}
                                                columns={4}
                                                hasAvatar={false}
                                            />
                                        ) : orders.length === 0 ? (
                                            <div className="p-10 text-center text-sm text-slate-500">
                                                No orders found for this customer
                                                {branchFilter ? ' at the selected branch' : ''}.
                                            </div>
                                        ) : (
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left border-collapse">
                                                    <thead>
                                                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                                            <th className="py-3 px-4">Order &amp; Date</th>
                                                            <th className="py-3 px-3">Branch</th>
                                                            <th className="py-3 px-3">Items</th>
                                                            <th className="py-3 px-3">Amount</th>
                                                            <th className="py-3 px-4 text-right">Status</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 text-sm">
                                                        {orders.map((order) => (
                                                            <tr
                                                                key={order._id}
                                                                className="hover:bg-slate-50/70 transition-colors"
                                                            >
                                                                <td className="py-3 px-4">
                                                                    <p className="font-mono text-xs font-semibold text-slate-800">
                                                                        #{order._id.slice(-8).toUpperCase()}
                                                                    </p>
                                                                    <p className="text-[11px] text-slate-500">
                                                                        {new Date(
                                                                            order.createdAt,
                                                                        ).toLocaleDateString('en-IN', {
                                                                            day: '2-digit',
                                                                            month: 'short',
                                                                            year: 'numeric',
                                                                        })}
                                                                    </p>
                                                                </td>
                                                                <td className="py-3 px-3">
                                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800">
                                                                        <StorefrontOutlinedIcon
                                                                            sx={{ fontSize: 14 }}
                                                                            className="text-indigo-500"
                                                                        />
                                                                        {order.branch?.name || 'Branch'}
                                                                    </span>
                                                                </td>
                                                                <td className="py-3 px-3 text-xs text-slate-600">
                                                                    {order.itemsCount} item
                                                                    {order.itemsCount === 1 ? '' : 's'}
                                                                </td>
                                                                <td className="py-3 px-3 font-semibold text-slate-900">
                                                                    &#8377;
                                                                    {(order.totalAmount ?? 0).toLocaleString(
                                                                        'en-IN',
                                                                    )}
                                                                </td>
                                                                <td className="py-3 px-4 text-right">
                                                                    <Chip
                                                                        size="small"
                                                                        label={order.status}
                                                                        color={getOrderStatusColor(
                                                                            order.status,
                                                                        )}
                                                                        variant="outlined"
                                                                    />
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}

                                        <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                            <p className="text-xs text-slate-500">
                                                Showing{' '}
                                                <span className="font-semibold text-slate-800">
                                                    {startItem}
                                                </span>
                                                –
                                                <span className="font-semibold text-slate-800">
                                                    {endItem}
                                                </span>{' '}
                                                of{' '}
                                                <span className="font-semibold text-slate-800">
                                                    {totalOrdersCount}
                                                </span>{' '}
                                                orders
                                            </p>
                                            <Pagination
                                                size="small"
                                                shape="rounded"
                                                color="primary"
                                                count={totalPages}
                                                page={page}
                                                onChange={(_e, nextPage) => setPage(nextPage)}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {activeTab === 1 && (
                                <CustomerProfileFormTab
                                    key={currentCustomer._id}
                                    customer={currentCustomer}
                                    onUpdated={(updated) => {
                                        setCurrentCustomer(updated);
                                        onCustomerUpdated();
                                    }}
                                />
                            )}
                        </div>
                    </div>
                )}
            </Drawer>
            {isSuperAdmin && currentCustomer && (
                <ActiveSessionsModal
                    isOpen={sessionsOpen}
                    targetUser={{
                        _id: currentCustomer._id,
                        name: currentCustomer.name,
                        email: currentCustomer.email,
                        role: UserRole.USER,
                    }}
                    onClose={() => setSessionsOpen(false)}
                />
            )}
        </>
    );
};

export default CustomerManageDrawer;
