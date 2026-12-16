import { useCallback, useEffect, useState } from 'react';
import {
    Button,
    Chip,
    FormControl,
    InputAdornment,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    Tab,
    Tabs,
    TextField,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import SupportAgentOutlinedIcon from '@mui/icons-material/SupportAgentOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';

import { getAdminSupportRequestsApi } from '../../api/apiMethods';
import {
    ISupportAdminListResponse,
    ISupportAdminSummary,
    ISupportRequest,
    SupportRequestStatus,
    SupportRequestType,
} from '../../types';
import StatSummaryCard from '../../components/cards/StatSummaryCard';
import ApiErrorState from '../../components/common/ApiErrorState';
import TableRowsSkeleton from '../../components/shimmer/TableRowsSkeleton';
import SupportDetailDrawer from '../../components/admin/SupportDetailDrawer';

const INITIAL_SUMMARY: ISupportAdminSummary = {
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    contacts: 0,
    tickets: 0,
};

const getStatusColor = (status: SupportRequestStatus): 'warning' | 'info' | 'success' | 'default' => {
    if (status === 'open') return 'warning';
    if (status === 'in_progress') return 'info';
    if (status === 'resolved') return 'success';
    return 'default';
};

const SupportCenter: React.FC = () => {
    const [items, setItems] = useState<ISupportRequest[]>([]);
    const [summary, setSummary] = useState<ISupportAdminSummary>(INITIAL_SUMMARY);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);

    const [typeFilter, setTypeFilter] = useState<SupportRequestType | ''>('');
    const [statusFilter, setStatusFilter] = useState<SupportRequestStatus | ''>('');
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(10);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);

    const [selectedItem, setSelectedItem] = useState<ISupportRequest | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchSupportRequests = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const response = await getAdminSupportRequestsApi({
                page,
                limit,
                type: typeFilter,
                status: statusFilter,
                search: debouncedSearch || undefined,
            });
            const data = response.data as ISupportAdminListResponse;
            setItems(data?.items ?? []);
            setSummary(data?.summary ?? INITIAL_SUMMARY);
            setTotalPages(Math.max(data?.numberOfPages || 1, 1));
            setTotalCount(data?.totalCount ?? 0);
        } catch (err: unknown) {
            setLoadError((err as Error).message || 'Failed to load client inquiries & tickets.');
            setItems([]);
        } finally {
            setIsLoading(false);
        }
    }, [page, limit, typeFilter, statusFilter, debouncedSearch]);

    useEffect(() => {
        void fetchSupportRequests();
    }, [fetchSupportRequests]);

    const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalCount);

    const tabIndex = typeFilter === 'contact' ? 1 : typeFilter === 'ticket' ? 2 : 0;

    return (
        <div className="space-y-5">
            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatSummaryCard
                    title="Total Submissions"
                    value={summary.total}
                    subtitle={`${summary.contacts} contacts · ${summary.tickets} tickets`}
                    isLoading={isLoading}
                    error={loadError}
                />
                <StatSummaryCard
                    title="Open"
                    value={summary.open}
                    valueClassName="text-amber-600"
                    subtitle="Awaiting response"
                    isLoading={isLoading}
                    error={loadError}
                />
                <StatSummaryCard
                    title="In Progress"
                    value={summary.inProgress}
                    valueClassName="text-indigo-600"
                    subtitle="Being investigated"
                    isLoading={isLoading}
                    error={loadError}
                />
                <StatSummaryCard
                    title="Resolved / Closed"
                    value={summary.resolved}
                    valueClassName="text-emerald-600"
                    subtitle="Completed submissions"
                    isLoading={isLoading}
                    error={loadError}
                />
            </div>

            {/* Type Tabs + Filters */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                <div className="px-4 border-b border-slate-100">
                    <Tabs
                        value={tabIndex}
                        onChange={(_e, next: number) => {
                            setTypeFilter(next === 1 ? 'contact' : next === 2 ? 'ticket' : '');
                            setPage(1);
                        }}
                        sx={{
                            '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 48 },
                        }}
                    >
                        <Tab label={`All (${summary.total})`} />
                        <Tab label={`Contact Us (${summary.contacts})`} />
                        <Tab label={`Customer Tickets (${summary.tickets})`} />
                    </Tabs>
                </div>

                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3">
                    <div className="md:col-span-6">
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Search reference #, client name, email, or subject..."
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

                    <div className="md:col-span-3">
                        <FormControl fullWidth size="small">
                            <InputLabel id="support-status-filter-label">Status</InputLabel>
                            <Select
                                labelId="support-status-filter-label"
                                value={statusFilter}
                                label="Status"
                                onChange={(e) => {
                                    setStatusFilter(e.target.value as SupportRequestStatus | '');
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">All Statuses</MenuItem>
                                <MenuItem value="open">Open</MenuItem>
                                <MenuItem value="in_progress">In Progress</MenuItem>
                                <MenuItem value="resolved">Resolved</MenuItem>
                                <MenuItem value="closed">Closed</MenuItem>
                            </Select>
                        </FormControl>
                    </div>

                    <div className="md:col-span-3">
                        <FormControl fullWidth size="small">
                            <InputLabel id="support-limit-label">Per Page</InputLabel>
                            <Select
                                labelId="support-limit-label"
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

            {/* Table Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                {isLoading ? (
                    <TableRowsSkeleton rows={Math.min(limit, 8)} columns={6} hasAvatar={false} />
                ) : loadError ? (
                    <ApiErrorState message={loadError} onRetry={fetchSupportRequests} className="p-12" />
                ) : items.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                            <SupportAgentOutlinedIcon />
                        </div>
                        <p className="text-sm font-semibold text-slate-800">No inquiries or tickets found</p>
                        <p className="text-xs text-slate-500 mt-1">
                            Guest Contact Us messages and logged-in customer tickets will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Ref &amp; Type</th>
                                    <th className="py-3.5 px-4">Client</th>
                                    <th className="py-3.5 px-4">Subject</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-4">Submitted</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {items.map((row) => (
                                    <tr key={row._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-3.5 px-5">
                                            <p className="font-mono text-xs font-bold text-slate-900">
                                                {row.ticketNumber}
                                            </p>
                                            <span
                                                className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                                    row.type === 'contact'
                                                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                        : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                                }`}
                                            >
                                                {row.type === 'contact' ? 'Contact Us' : 'Ticket'}
                                            </span>
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <p className="font-semibold text-slate-900">{row.name}</p>
                                            <p className="text-xs text-slate-500">{row.email}</p>
                                            {row.phone && (
                                                <p className="text-[11px] text-slate-400">{row.phone}</p>
                                            )}
                                        </td>

                                        <td className="py-3.5 px-4 max-w-xs">
                                            <p className="font-medium text-slate-900 truncate">
                                                {row.subject}
                                            </p>
                                            <p className="text-xs text-slate-500 truncate">{row.message}</p>
                                        </td>

                                        <td className="py-3.5 px-4">
                                            <Chip
                                                size="small"
                                                label={row.status.replace('_', ' ')}
                                                color={getStatusColor(row.status)}
                                                variant="outlined"
                                            />
                                        </td>

                                        <td className="py-3.5 px-4 text-xs text-slate-500">
                                            {new Date(row.createdAt).toLocaleDateString('en-IN', {
                                                day: '2-digit',
                                                month: 'short',
                                                year: 'numeric',
                                            })}
                                        </td>

                                        <td className="py-3.5 px-5 text-right">
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                startIcon={<VisibilityOutlinedIcon sx={{ fontSize: 15 }} />}
                                                onClick={() => setSelectedItem(row)}
                                                sx={{
                                                    textTransform: 'none',
                                                    borderRadius: '10px',
                                                    fontWeight: 600,
                                                }}
                                            >
                                                View &amp; Reply
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                        Showing <span className="font-semibold text-slate-800">{startItem}</span>–
                        <span className="font-semibold text-slate-800">{endItem}</span> of{' '}
                        <span className="font-semibold text-slate-800">{totalCount}</span> submissions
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

            <SupportDetailDrawer
                open={Boolean(selectedItem)}
                item={selectedItem}
                onClose={() => setSelectedItem(null)}
                onUpdated={fetchSupportRequests}
            />
        </div>
    );
};

export default SupportCenter;
