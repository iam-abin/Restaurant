import React, { useCallback, useEffect, useState } from 'react';
import {
    Avatar,
    Button,
    Chip,
    Drawer,
    FormControl,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    Switch,
    Tab,
    Tabs,
    TextField,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import {
    getAdminProductBranchesApi,
    toggleAdminProductBranchOverrideApi,
    toggleAdminProductStatusApi,
} from '../../api/apiMethods/menu';
import { IAdminProductBranchesResponse, IAdminProductBranchStatusItem, IAdminProductItem } from '../../types';
import { hotToastMessage } from '../../utils';
import TableRowsSkeleton from '../shimmer/TableRowsSkeleton';

interface IProductBranchesDrawerProps {
    open: boolean;
    product: IAdminProductItem | null;
    onClose: () => void;
    onCatalogChanged: () => void;
}

const ProductBranchesDrawer: React.FC<IProductBranchesDrawerProps> = ({
    open,
    product,
    onClose,
    onCatalogChanged,
}) => {
    const [data, setData] = useState<IAdminProductBranchesResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(10);
    const [togglingBranchId, setTogglingBranchId] = useState<string | null>(null);
    const [togglingGlobal, setTogglingGlobal] = useState<boolean>(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        if (open) {
            setPage(1);
            setStatusFilter('');
            setSearch('');
            setDebouncedSearch('');
        }
    }, [open, product?._id]);

    const fetchBranchStatuses = useCallback(async () => {
        if (!open || !product?._id) return;
        setIsLoading(true);
        try {
            const res = await getAdminProductBranchesApi(product._id, {
                page,
                limit,
                search: debouncedSearch || undefined,
                status: statusFilter || undefined,
            });
            if (res.data) {
                setData(res.data);
            }
        } catch {
            setData(null);
        } finally {
            setIsLoading(false);
        }
    }, [open, product?._id, page, limit, debouncedSearch, statusFilter]);

    useEffect(() => {
        fetchBranchStatuses();
    }, [fetchBranchStatuses]);

    const handleGlobalToggle = async (): Promise<void> => {
        if (!product?._id) return;
        setTogglingGlobal(true);
        try {
            const res = await toggleAdminProductStatusApi(product._id);
            hotToastMessage(res.message || 'Global status updated', 'success');
            await fetchBranchStatuses();
            onCatalogChanged();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to toggle product globally', 'error');
        } finally {
            setTogglingGlobal(false);
        }
    };

    const handleBranchToggle = async (branch: IAdminProductBranchStatusItem): Promise<void> => {
        if (!product?._id) return;
        setTogglingBranchId(branch.branchId);
        try {
            const res = await toggleAdminProductBranchOverrideApi(product._id, branch.branchId);
            hotToastMessage(res.message || 'Branch status updated', 'success');
            await fetchBranchStatuses();
            onCatalogChanged();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to update branch status', 'error');
        } finally {
            setTogglingBranchId(null);
        }
    };

    const currentProduct = data?.product ?? product;
    const totalCount = data?.totalCount ?? 0;
    const totalPages = Math.max(data?.numberOfPages || 1, 1);
    const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalCount);

    return (
        <Drawer
            anchor="right"
            open={open}
            onClose={onClose}
            PaperProps={{
                sx: {
                    width: { xs: '100%', sm: 660, lg: 800 },
                    backgroundColor: (theme) => (theme.palette.mode === 'dark' ? '#0b1120' : '#f8fafc'),
                },
            }}
        >
            {currentProduct && (
                <div className="flex flex-col h-full">
                    {/* Header */}
                    <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 border-b border-slate-800">
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                                <Avatar
                                    src={currentProduct.imageUrl || undefined}
                                    variant="rounded"
                                    sx={{ width: 52, height: 52, bgcolor: '#4f46e5' }}
                                >
                                    <FastfoodOutlinedIcon />
                                </Avatar>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-xl font-bold truncate">{currentProduct.name}</h2>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                                currentProduct.isClosed
                                                    ? 'bg-rose-500/20 text-rose-200 border-rose-400/30'
                                                    : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                                            }`}
                                        >
                                            {currentProduct.isClosed
                                                ? 'Globally Disabled'
                                                : 'Globally Active'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-300 mt-1">
                                        {currentProduct.cuisine} &bull; &#8377;{currentProduct.salePrice}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <Button
                                    size="small"
                                    variant="contained"
                                    color={currentProduct.isClosed ? 'success' : 'error'}
                                    disabled={togglingGlobal}
                                    onClick={handleGlobalToggle}
                                    sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600 }}
                                >
                                    {currentProduct.isClosed ? 'Enable Everywhere' : 'Disable Everywhere'}
                                </Button>
                                <IconButton
                                    onClick={onClose}
                                    size="small"
                                    sx={{
                                        color: '#cbd5e1',
                                        '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' },
                                    }}
                                    aria-label="Close branch status drawer"
                                >
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 mt-5">
                            <div className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                                <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                    Active Branches
                                </p>
                                <p className="text-xl font-bold text-emerald-300 mt-0.5">
                                    {data?.counts.active ?? 0}
                                </p>
                            </div>
                            <div className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                                <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                    Inactive Branches
                                </p>
                                <p className="text-xl font-bold text-rose-300 mt-0.5">
                                    {data?.counts.inactive ?? 0}
                                </p>
                            </div>
                            <div className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                                <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                    Total Branches
                                </p>
                                <p className="text-xl font-bold mt-0.5">{data?.counts.total ?? 0}</p>
                            </div>
                        </div>
                    </div>

                    {/* Controls */}
                    <div className="p-5 sm:p-6 space-y-4 flex-1 overflow-y-auto">
                        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-3">
                            <Tabs
                                value={statusFilter}
                                onChange={(_e, next: string) => {
                                    setStatusFilter(next);
                                    setPage(1);
                                }}
                                sx={{
                                    '& .MuiTab-root': {
                                        textTransform: 'none',
                                        fontWeight: 600,
                                        minHeight: 48,
                                    },
                                }}
                            >
                                <Tab value="" label={`All (${data?.counts.total ?? 0})`} />
                                <Tab value="active" label={`Active (${data?.counts.active ?? 0})`} />
                                <Tab value="inactive" label={`Inactive (${data?.counts.inactive ?? 0})`} />
                            </Tabs>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <TextField
                                size="small"
                                placeholder="Search branch name or city..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="flex-1"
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
                            <FormControl size="small" sx={{ minWidth: 120 }}>
                                <InputLabel id="prod-branch-limit-label">Per Page</InputLabel>
                                <Select
                                    labelId="prod-branch-limit-label"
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
                            {isLoading ? (
                                <TableRowsSkeleton
                                    compact
                                    rows={Math.min(limit, 5)}
                                    columns={4}
                                    hasAvatar={false}
                                />
                            ) : !data?.branches.length ? (
                                <div className="p-10 text-center text-sm text-slate-500">
                                    No branches matched the current filter.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                                <th className="py-3 px-4">Branch</th>
                                                <th className="py-3 px-3">Effective Status</th>
                                                <th className="py-3 px-3">Reason / Scope</th>
                                                <th className="py-3 px-4 text-right">Branch Toggle</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 text-sm">
                                            {data.branches.map((branch) => (
                                                <tr
                                                    key={branch.branchId}
                                                    className="hover:bg-slate-50/70 transition-colors"
                                                >
                                                    <td className="py-3 px-4">
                                                        <div className="flex items-center gap-2">
                                                            <StorefrontOutlinedIcon
                                                                sx={{ fontSize: 16 }}
                                                                className="text-indigo-500"
                                                            />
                                                            <div>
                                                                <p className="font-semibold text-slate-900">
                                                                    {branch.branchName}
                                                                </p>
                                                                <p className="text-xs text-slate-500">
                                                                    {branch.city
                                                                        ? `${branch.city}, ${branch.country}`
                                                                        : 'Location not set'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 px-3">
                                                        <Chip
                                                            size="small"
                                                            label={
                                                                branch.isActiveForBranch
                                                                    ? 'Active'
                                                                    : 'Inactive'
                                                            }
                                                            color={
                                                                branch.isActiveForBranch ? 'success' : 'error'
                                                            }
                                                            variant="outlined"
                                                        />
                                                    </td>
                                                    <td className="py-3 px-3 text-xs text-slate-600">
                                                        {branch.disabledReason === 'global'
                                                            ? 'Disabled by Super Admin'
                                                            : branch.disabledReason === 'branch'
                                                              ? 'Disabled at this branch'
                                                              : branch.disabledReason === 'branch_blocked'
                                                                ? 'Branch is blocked'
                                                                : 'Live on branch menu'}
                                                    </td>
                                                    <td className="py-3 px-4 text-right">
                                                        <Switch
                                                            size="small"
                                                            checked={!branch.branchDisabled}
                                                            disabled={
                                                                branch.globalDisabled ||
                                                                branch.branchIsBlocked ||
                                                                togglingBranchId === branch.branchId
                                                            }
                                                            onChange={() => handleBranchToggle(branch)}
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
                                    Showing <span className="font-semibold text-slate-800">{startItem}</span>–
                                    <span className="font-semibold text-slate-800">{endItem}</span> of{' '}
                                    <span className="font-semibold text-slate-800">{totalCount}</span>{' '}
                                    branches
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
                </div>
            )}
        </Drawer>
    );
};

export default ProductBranchesDrawer;
