import { useCallback, useEffect, useState } from 'react';
import {
    Avatar,
    Button,
    Chip,
    CircularProgress,
    FormControl,
    InputAdornment,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    TextField,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import PeopleOutlineOutlinedIcon from '@mui/icons-material/PeopleOutlineOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import FilterAltOffOutlinedIcon from '@mui/icons-material/FilterAltOffOutlined';

import { blockUnblockUserApi, getBranchesApi, getCustomersAdminApi } from '../../api/apiMethods';
import { IBranchListItem, ICustomerAdminItem, ICustomerAdminSummary, IUser } from '../../types';
import { hotToastMessage } from '../../utils';
import { useConfirmationContext } from '../../context/confirmationContext';
import CustomerManageDrawer from '../../components/admin/CustomerManageDrawer';

const INITIAL_SUMMARY: ICustomerAdminSummary = {
    totalCustomers: 0,
    activeCustomers: 0,
    blockedCustomers: 0,
    verifiedCustomers: 0,
};

const UsersList: React.FC = () => {
    const { showConfirmation } = useConfirmationContext();
    const [customers, setCustomers] = useState<ICustomerAdminItem[]>([]);
    const [summary, setSummary] = useState<ICustomerAdminSummary>(INITIAL_SUMMARY);
    const [branches, setBranches] = useState<IBranchListItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [branchFilter, setBranchFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(10);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);

    const [selectedCustomer, setSelectedCustomer] = useState<ICustomerAdminItem | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        (async () => {
            try {
                const res = await getBranchesApi({ page: 1, limit: 100 });
                setBranches(res.data?.restaurants ?? []);
            } catch {
                // Non-blocking: filter still works with All Branches
            }
        })();
    }, []);

    const fetchCustomers = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await getCustomersAdminApi({
                page,
                limit,
                search: debouncedSearch || undefined,
                branchId: branchFilter || undefined,
                status: statusFilter || undefined,
            });
            if (res.data) {
                setCustomers(res.data.customers ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
                setTotalCount(res.data.totalCount ?? 0);
                setSummary(res.data.summary ?? INITIAL_SUMMARY);
            }
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to load customers', 'error');
        } finally {
            setIsLoading(false);
        }
    }, [page, limit, debouncedSearch, branchFilter, statusFilter]);

    useEffect(() => {
        fetchCustomers();
    }, [fetchCustomers]);

    const handleToggleBlock = (customer: ICustomerAdminItem): void => {
        showConfirmation({
            title: `${customer.isBlocked ? 'Unblock' : 'Block'} ${customer.name}?`,
            description: customer.isBlocked
                ? 'Customer will regain login and self-ordering access.'
                : 'Blocked customers will be prevented from signing in or placing orders.',
            okayText: customer.isBlocked ? 'Unblock' : 'Block',
            closeText: 'Cancel',
            onAgree: async () => {
                try {
                    const res = await blockUnblockUserApi(customer._id);
                    const updated = res?.data as IUser | undefined;
                    setCustomers((prev) =>
                        prev.map((item) =>
                            item._id === customer._id
                                ? { ...item, isBlocked: updated?.isBlocked ?? !customer.isBlocked }
                                : item,
                        ),
                    );
                    hotToastMessage(res?.message || 'Customer status updated', 'success');
                    fetchCustomers();
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to update customer status', 'error');
                }
            },
        });
    };

    const hasActiveFilters = Boolean(search || branchFilter || statusFilter);
    const resetFilters = (): void => {
        setSearch('');
        setDebouncedSearch('');
        setBranchFilter('');
        setStatusFilter('');
        setPage(1);
    };

    const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalCount);

    return (
        <div className="space-y-5">
            {/* Executive Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Total Customers
                    </p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">
                        {summary.totalCustomers.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Registered customer accounts</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active</p>
                    <p className="text-2xl font-bold text-emerald-600 mt-1">
                        {summary.activeCustomers.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Eligible to place orders</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Blocked</p>
                    <p className="text-2xl font-bold text-rose-600 mt-1">
                        {summary.blockedCustomers.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Restricted accounts</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Verified</p>
                    <p className="text-2xl font-bold text-indigo-600 mt-1">
                        {summary.verifiedCustomers.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">Email verified customers</p>
                </div>
            </div>

            {/* Filter Toolbar */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">Customers Management</h2>
                        <p className="text-xs text-slate-500">
                            Filter customers by branch orders, search contact info, and manage profiles or
                            access.
                        </p>
                    </div>
                    {hasActiveFilters && (
                        <Button
                            size="small"
                            variant="text"
                            startIcon={<FilterAltOffOutlinedIcon fontSize="small" />}
                            onClick={resetFilters}
                            sx={{ textTransform: 'none', fontWeight: 600, color: '#4f46e5' }}
                        >
                            Clear Filters
                        </Button>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-4">
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Search name, email, or phone..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            slotProps={{
                                input: {
                                    startAdornment: (
                                        <InputAdornment position="start">
                                            <SearchIcon fontSize="small" className="text-slate-400" />
                                        </InputAdornment>
                                    ),
                                },
                            }}
                        />
                    </div>

                    <div className="md:col-span-4">
                        <FormControl fullWidth size="small">
                            <InputLabel id="customers-branch-filter-label">Branch Filter</InputLabel>
                            <Select
                                labelId="customers-branch-filter-label"
                                value={branchFilter}
                                label="Branch Filter"
                                onChange={(e) => {
                                    setBranchFilter(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">All Branches</MenuItem>
                                {branches.map((branch) => (
                                    <MenuItem key={branch._id} value={branch._id}>
                                        {branch.name}
                                        {branch.addressId?.city ? ` — ${branch.addressId.city}` : ''}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </div>

                    <div className="md:col-span-2">
                        <FormControl fullWidth size="small">
                            <InputLabel id="customers-status-filter-label">Status</InputLabel>
                            <Select
                                labelId="customers-status-filter-label"
                                value={statusFilter}
                                label="Status"
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">All Statuses</MenuItem>
                                <MenuItem value="active">Active</MenuItem>
                                <MenuItem value="blocked">Blocked</MenuItem>
                                <MenuItem value="verified">Verified</MenuItem>
                                <MenuItem value="unverified">Unverified</MenuItem>
                            </Select>
                        </FormControl>
                    </div>

                    <div className="md:col-span-2">
                        <FormControl fullWidth size="small">
                            <InputLabel id="customers-limit-label">Per Page</InputLabel>
                            <Select
                                labelId="customers-limit-label"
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
                </div>
            </div>

            {/* Paginated Customers Table */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                {isLoading ? (
                    <div className="flex justify-center py-14">
                        <CircularProgress />
                    </div>
                ) : customers.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                            <PeopleOutlineOutlinedIcon />
                        </div>
                        <p className="text-sm font-semibold text-slate-800">No customers matched</p>
                        <p className="text-xs text-slate-500 mt-1">
                            {branchFilter
                                ? 'No customers have placed orders at the selected branch with these filters.'
                                : 'Try clearing or adjusting your search and status filters.'}
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Customer</th>
                                    <th className="py-3.5 px-4">Phone &amp; Location</th>
                                    <th className="py-3.5 px-4">Branches Ordered</th>
                                    <th className="py-3.5 px-4">Orders &amp; Spend</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {customers.map((customer) => (
                                    <tr key={customer._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-3.5 px-5">
                                            <div className="flex items-center gap-3">
                                                <Avatar
                                                    src={customer.imageUrl || undefined}
                                                    sx={{
                                                        width: 40,
                                                        height: 40,
                                                        bgcolor: '#eef2ff',
                                                        color: '#4338ca',
                                                        fontWeight: 700,
                                                        fontSize: '0.9rem',
                                                    }}
                                                >
                                                    {customer.name?.[0]?.toUpperCase() || 'C'}
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <p className="font-semibold text-slate-900 truncate">
                                                            {customer.name}
                                                        </p>
                                                        {customer.isVerified && (
                                                            <VerifiedOutlinedIcon
                                                                sx={{ fontSize: 15 }}
                                                                className="text-indigo-500 shrink-0"
                                                            />
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-slate-500 truncate">
                                                        {customer.email}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <p className="text-xs font-medium text-slate-800">
                                                {customer.phone ?? 'No phone'}
                                            </p>
                                            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[200px]">
                                                {customer.address?.city
                                                    ? `${customer.address.city}${
                                                          customer.address.country
                                                              ? `, ${customer.address.country}`
                                                              : ''
                                                      }`
                                                    : 'No address'}
                                            </p>
                                        </td>

                                        <td className="py-3.5 px-4">
                                            {customer.branches && customer.branches.length > 0 ? (
                                                <div className="flex flex-wrap gap-1 max-w-[220px]">
                                                    {customer.branches.slice(0, 2).map((b) => (
                                                        <span
                                                            key={b._id}
                                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200"
                                                        >
                                                            <StorefrontOutlinedIcon sx={{ fontSize: 12 }} />
                                                            {b.name}
                                                        </span>
                                                    ))}
                                                    {customer.branches.length > 2 && (
                                                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                                            +{customer.branches.length - 2} more
                                                        </span>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-slate-400">No orders yet</span>
                                            )}
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <p className="text-xs font-bold text-slate-900">
                                                {customer.totalOrders} order
                                                {customer.totalOrders === 1 ? '' : 's'}
                                                <span className="text-slate-400 font-normal"> &bull; </span>
                                                <span className="text-emerald-700">
                                                    &#8377;
                                                    {(customer.totalSpent ?? 0).toLocaleString('en-IN')}
                                                </span>
                                            </p>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                {customer.lastOrderAt
                                                    ? `Last: ${new Date(
                                                          customer.lastOrderAt,
                                                      ).toLocaleDateString('en-IN')}`
                                                    : 'Never ordered'}
                                            </p>
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <Chip
                                                size="small"
                                                label={customer.isBlocked ? 'Blocked' : 'Active'}
                                                color={customer.isBlocked ? 'error' : 'success'}
                                                variant="outlined"
                                            />
                                        </td>

                                        <td className="py-3.5 px-5 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={
                                                        <ManageAccountsOutlinedIcon sx={{ fontSize: 16 }} />
                                                    }
                                                    onClick={() => setSelectedCustomer(customer)}
                                                    sx={{
                                                        textTransform: 'none',
                                                        borderRadius: '10px',
                                                        fontWeight: 600,
                                                        borderColor: '#c7d2fe',
                                                        color: '#4338ca',
                                                        '&:hover': {
                                                            borderColor: '#4f46e5',
                                                            backgroundColor: '#eef2ff',
                                                        },
                                                    }}
                                                >
                                                    Manage
                                                </Button>
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color={customer.isBlocked ? 'success' : 'error'}
                                                    onClick={() => handleToggleBlock(customer)}
                                                    sx={{
                                                        textTransform: 'none',
                                                        borderRadius: '10px',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {customer.isBlocked ? 'Unblock' : 'Block'}
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Backend Pagination Footer */}
                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                        Showing <span className="font-semibold text-slate-800">{startItem}</span>–
                        <span className="font-semibold text-slate-800">{endItem}</span> of{' '}
                        <span className="font-semibold text-slate-800">{totalCount}</span> customers
                    </p>
                    <Pagination
                        shape="rounded"
                        color="primary"
                        count={totalPages}
                        page={page}
                        onChange={(_e, nextPage) => setPage(nextPage)}
                    />
                </div>
            </div>

            <CustomerManageDrawer
                open={Boolean(selectedCustomer)}
                customer={selectedCustomer}
                branches={branches}
                initialBranchFilter={branchFilter}
                onClose={() => setSelectedCustomer(null)}
                onCustomerUpdated={fetchCustomers}
            />
        </div>
    );
};

export default UsersList;
