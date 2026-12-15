import { useCallback, useEffect, useState } from 'react';
import {
    Button,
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
import FilterAltOffOutlinedIcon from '@mui/icons-material/FilterAltOffOutlined';

import { blockUnblockUserApi, getBranchesApi, getCustomersAdminApi } from '../../api/apiMethods';
import {
    IAdminSessionTargetUser,
    IBranchListItem,
    ICustomerAdminItem,
    ICustomerAdminSummary,
    IUser,
    UserRole,
} from '../../types';
import { checkRole, hotToastMessage } from '../../utils';
import { useAppSelector } from '../../redux/hooks';
import { useConfirmationContext } from '../../context/confirmationContext';
import CustomerManageDrawer from '../../components/admin/CustomerManageDrawer';
import CustomerTableRow from '../../components/admin/CustomerTableRow';
import StatSummaryCard from '../../components/cards/StatSummaryCard';
import ApiErrorState from '../../components/common/ApiErrorState';
import TableRowsSkeleton from '../../components/shimmer/TableRowsSkeleton';
import ActiveSessionsModal from '../../components/modal/ActiveSessionsModal';

const INITIAL_SUMMARY: ICustomerAdminSummary = {
    totalCustomers: 0,
    activeCustomers: 0,
    blockedCustomers: 0,
    verifiedCustomers: 0,
};

const UsersList: React.FC = () => {
    const { showConfirmation } = useConfirmationContext();
    const authUser = useAppSelector((store) => store.authReducer.authData);
    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, authUser?.role);
    const [customers, setCustomers] = useState<ICustomerAdminItem[]>([]);
    const [summary, setSummary] = useState<ICustomerAdminSummary>(INITIAL_SUMMARY);
    const [branches, setBranches] = useState<IBranchListItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [branchFilter, setBranchFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(10);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);

    const [selectedCustomer, setSelectedCustomer] = useState<ICustomerAdminItem | null>(null);
    const [sessionTargetUser, setSessionTargetUser] = useState<IAdminSessionTargetUser | null>(null);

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
        setLoadError(null);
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
            const message = (error as Error).message || 'Failed to load customers';
            setLoadError(message);
            setCustomers([]);
            setTotalCount(0);
            setSummary(INITIAL_SUMMARY);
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
                <StatSummaryCard
                    title="Total Customers"
                    value={summary.totalCustomers}
                    subtitle="Registered customer accounts"
                    isLoading={isLoading}
                    error={loadError}
                />
                <StatSummaryCard
                    title="Active"
                    value={summary.activeCustomers}
                    valueClassName="text-emerald-600"
                    subtitle="Eligible to place orders"
                    isLoading={isLoading}
                    error={loadError}
                />
                <StatSummaryCard
                    title="Blocked"
                    value={summary.blockedCustomers}
                    valueClassName="text-rose-600"
                    subtitle="Restricted accounts"
                    isLoading={isLoading}
                    error={loadError}
                />
                <StatSummaryCard
                    title="Verified"
                    value={summary.verifiedCustomers}
                    valueClassName="text-indigo-600"
                    subtitle="Email verified customers"
                    isLoading={isLoading}
                    error={loadError}
                />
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
                    <TableRowsSkeleton rows={Math.min(limit, 8)} columns={6} />
                ) : loadError ? (
                    <ApiErrorState message={loadError} onRetry={fetchCustomers} className="p-12" />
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
                                    <CustomerTableRow
                                        key={customer._id}
                                        customer={customer}
                                        isSuperAdmin={isSuperAdmin}
                                        onManage={setSelectedCustomer}
                                        onViewSessions={setSessionTargetUser}
                                        onToggleBlock={handleToggleBlock}
                                    />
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

            <ActiveSessionsModal
                isOpen={Boolean(sessionTargetUser)}
                targetUser={sessionTargetUser}
                onClose={() => setSessionTargetUser(null)}
            />
        </div>
    );
};

export default UsersList;
