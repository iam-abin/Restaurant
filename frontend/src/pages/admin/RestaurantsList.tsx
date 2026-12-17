import { useCallback, useEffect, useState } from 'react';
import {
    Avatar,
    Button,
    Chip,
    FormControl,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    TextField,
    Tooltip,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddBusinessOutlinedIcon from '@mui/icons-material/AddBusinessOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';

import { getBranchesApi, toggleBranchBlockApi } from '../../api/apiMethods/restaurant';
import { indigoAvatarSx, indigoOutlinedBtnSx } from '../../utils/muiThemeSx';
import { IBranchListItem, UserRole } from '../../types';
import { checkRole, hotToastMessage } from '../../utils';
import { useAppSelector } from '../../redux/hooks';
import { useConfirmationContext } from '../../context/confirmationContext';
import BranchFormModal from '../../components/admin/BranchFormModal';
import BranchStaffDrawer from '../../components/admin/BranchStaffDrawer';
import DefaultTimingModal from '../../components/admin/DefaultTimingModal';
import BranchTimingModal from '../../components/admin/BranchTimingModal';
import BranchFeaturesModal from '../../components/admin/BranchFeaturesModal';
import ApiErrorState from '../../components/common/ApiErrorState';
import TableRowsSkeleton from '../../components/shimmer/TableRowsSkeleton';

const RestaurantsList: React.FC = () => {
    const { showConfirmation } = useConfirmationContext();
    const [branches, setBranches] = useState<IBranchListItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(10);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);

    const authData = useAppSelector((store) => store.authReducer.authData);
    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, authData?.role);
    const [branchModalOpen, setBranchModalOpen] = useState<boolean>(false);
    const [editingBranch, setEditingBranch] = useState<IBranchListItem | null>(null);
    const [staffDrawerBranch, setStaffDrawerBranch] = useState<IBranchListItem | null>(null);
    const [defaultTimingOpen, setDefaultTimingOpen] = useState<boolean>(false);
    const [timingModalBranch, setTimingModalBranch] = useState<IBranchListItem | null>(null);
    const [featuresModalBranch, setFeaturesModalBranch] = useState<IBranchListItem | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchBranches = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const res = await getBranchesApi({
                page,
                limit,
                search: debouncedSearch || undefined,
                status: statusFilter || undefined,
            });
            if (res.data) {
                setBranches(res.data.restaurants ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
                setTotalCount(res.data.totalCount ?? 0);
            }
        } catch (error: unknown) {
            const message = (error as Error).message || 'Failed to load branches';
            setLoadError(message);
            setBranches([]);
            setTotalCount(0);
        } finally {
            setIsLoading(false);
        }
    }, [page, limit, debouncedSearch, statusFilter]);

    useEffect(() => {
        fetchBranches();
    }, [fetchBranches]);

    const handleToggleBlock = (branch: IBranchListItem): void => {
        showConfirmation({
            title: `${branch.isBlocked ? 'Activate' : 'Block'} ${branch.name}?`,
            description: branch.isBlocked
                ? 'Customers will be able to browse and order from this branch again.'
                : 'This branch will be marked blocked across the platform.',
            okayText: branch.isBlocked ? 'Activate' : 'Block',
            closeText: 'Cancel',
            onAgree: async () => {
                try {
                    const res = await toggleBranchBlockApi(branch._id);
                    hotToastMessage(res.message || 'Branch status updated', 'success');
                    await fetchBranches();
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to update branch status', 'error');
                }
            },
        });
    };

    const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalCount);

    return (
        <div className="space-y-5">
            {/* Header & Primary Action */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                    <div className="flex items-center gap-2.5">
                        <h2 className="text-xl font-bold text-slate-900">Branches &amp; Restaurants</h2>
                        {loadError ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-200">
                                Something went wrong
                            </span>
                        ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {totalCount} total
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                        Create restaurant branches, manage locations, and oversee branch admins and branch
                        executives per outlet.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {isSuperAdmin && (
                        <Button
                            variant="outlined"
                            startIcon={<ScheduleOutlinedIcon />}
                            onClick={() => setDefaultTimingOpen(true)}
                            sx={indigoOutlinedBtnSx({ borderRadius: '12px', px: 2, py: 1 })}
                        >
                            Default Timing
                        </Button>
                    )}
                    <Button
                        variant="contained"
                        startIcon={<AddBusinessOutlinedIcon />}
                        onClick={() => {
                            setEditingBranch(null);
                            setBranchModalOpen(true);
                        }}
                        sx={{
                            backgroundColor: '#4f46e5',
                            '&:hover': { backgroundColor: '#4338ca' },
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: '12px',
                            px: 2.5,
                            py: 1,
                            boxShadow: '0 6px 18px rgba(79, 70, 229, 0.25)',
                        }}
                    >
                        Add Branch
                    </Button>
                </div>
            </div>

            {/* Filter Toolbar */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <TextField
                    size="small"
                    placeholder="Search branch name, address, city, country..."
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

                <div className="flex flex-wrap items-center gap-3">
                    <FormControl size="small" sx={{ minWidth: 150 }}>
                        <InputLabel id="branch-status-filter-label">Status</InputLabel>
                        <Select
                            labelId="branch-status-filter-label"
                            value={statusFilter}
                            label="Status"
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setPage(1);
                            }}
                        >
                            <MenuItem value="">All Statuses</MenuItem>
                            <MenuItem value="active">Active Only</MenuItem>
                            <MenuItem value="blocked">Blocked Only</MenuItem>
                        </Select>
                    </FormControl>

                    <FormControl size="small" sx={{ minWidth: 120 }}>
                        <InputLabel id="branch-page-limit-label">Per Page</InputLabel>
                        <Select
                            labelId="branch-page-limit-label"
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

            {/* Paginated Branches Table */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                {isLoading ? (
                    <TableRowsSkeleton rows={Math.min(limit, 8)} columns={5} />
                ) : loadError ? (
                    <ApiErrorState message={loadError} onRetry={fetchBranches} className="p-12" />
                ) : branches.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                            <StorefrontOutlinedIcon />
                        </div>
                        <p className="text-sm font-semibold text-slate-800">No branches found</p>
                        <p className="text-xs text-slate-500 mt-1">
                            Try adjusting your search filter or click &ldquo;Add Branch&rdquo; to launch a new
                            restaurant outlet.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Branch</th>
                                    <th className="py-3.5 px-4">Location &amp; Contact</th>
                                    <th className="py-3.5 px-4">Branch Team</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {branches.map((branch) => (
                                    <tr key={branch._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-4 px-5">
                                            <div className="flex items-center gap-3.5">
                                                <Avatar
                                                    src={branch.imageUrl || undefined}
                                                    variant="rounded"
                                                    sx={indigoAvatarSx(44, '12px')}
                                                >
                                                    <StorefrontOutlinedIcon fontSize="small" />
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <p className="font-bold text-slate-900 truncate">
                                                        {branch.name}
                                                    </p>
                                                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                                        <AccessTimeOutlinedIcon sx={{ fontSize: 13 }} />
                                                        {branch.deliveryTime ?? 30} mins prep
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="py-4 px-4">
                                            <p className="text-xs font-medium text-slate-800 flex items-center gap-1">
                                                <LocationOnOutlinedIcon
                                                    sx={{ fontSize: 14 }}
                                                    className="text-slate-400"
                                                />
                                                {branch.addressId
                                                    ? `${branch.addressId.city}, ${branch.addressId.country}`
                                                    : 'Location pending'}
                                            </p>
                                            <p className="text-xs text-slate-500 mt-0.5 truncate max-w-[230px]">
                                                {branch.addressId?.address || '—'}
                                                {branch.phone ? ` • ${branch.phone}` : ''}
                                            </p>
                                        </td>

                                        <td className="py-4 px-4">
                                            <button
                                                type="button"
                                                onClick={() => setStaffDrawerBranch(branch)}
                                                className="flex flex-wrap items-center gap-1.5 group text-left"
                                            >
                                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 group-hover:bg-indigo-100 transition-colors">
                                                    {branch.staffCounts?.branchAdmins ?? 0} Admins
                                                </span>
                                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 group-hover:bg-amber-100 transition-colors">
                                                    {branch.staffCounts?.branchExecutives ?? 0} Executives
                                                </span>
                                            </button>
                                        </td>

                                        <td className="py-4 px-4">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <Chip
                                                    size="small"
                                                    label={branch.isBlocked ? 'Blocked' : 'Active'}
                                                    color={branch.isBlocked ? 'error' : 'success'}
                                                    variant="outlined"
                                                />
                                                {branch.timing && (
                                                    <Chip
                                                        size="small"
                                                        label={
                                                            branch.timing.todayHoliday
                                                                ? 'Holiday Today'
                                                                : branch.timing.usesDefaultTiming
                                                                  ? 'Default Timing'
                                                                  : 'Custom Timing'
                                                        }
                                                        color={
                                                            branch.timing.todayHoliday
                                                                ? 'warning'
                                                                : branch.timing.usesDefaultTiming
                                                                  ? 'default'
                                                                  : 'primary'
                                                        }
                                                        variant="outlined"
                                                    />
                                                )}
                                            </div>
                                            {branch.timing?.todayHoliday && (
                                                <p className="text-[11px] text-rose-600 mt-1 truncate max-w-[190px]">
                                                    {branch.timing.todayHoliday.reason}
                                                </p>
                                            )}
                                        </td>

                                        <td className="py-4 px-5 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                {isSuperAdmin && (
                                                    <>
                                                        <Tooltip title="Manage branch timings & holidays">
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => setTimingModalBranch(branch)}
                                                                sx={{
                                                                    color: '#4338ca',
                                                                    border: '1px solid #c7d2fe',
                                                                    borderRadius: '10px',
                                                                }}
                                                            >
                                                                <ScheduleOutlinedIcon sx={{ fontSize: 17 }} />
                                                            </IconButton>
                                                        </Tooltip>
                                                        <Tooltip title="Manage branch features & payment">
                                                            <IconButton
                                                                size="small"
                                                                onClick={() => setFeaturesModalBranch(branch)}
                                                                sx={{
                                                                    color: '#4338ca',
                                                                    border: '1px solid #c7d2fe',
                                                                    borderRadius: '10px',
                                                                }}
                                                            >
                                                                <TuneOutlinedIcon sx={{ fontSize: 17 }} />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </>
                                                )}

                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={<GroupOutlinedIcon sx={{ fontSize: 16 }} />}
                                                    onClick={() => setStaffDrawerBranch(branch)}
                                                    sx={indigoOutlinedBtnSx()}
                                                >
                                                    Staff
                                                </Button>

                                                <Tooltip title="Edit branch details">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => {
                                                            setEditingBranch(branch);
                                                            setBranchModalOpen(true);
                                                        }}
                                                        sx={{
                                                            color: '#475569',
                                                            border: '1px solid #e2e8f0',
                                                            borderRadius: '10px',
                                                        }}
                                                    >
                                                        <EditOutlinedIcon sx={{ fontSize: 17 }} />
                                                    </IconButton>
                                                </Tooltip>

                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color={branch.isBlocked ? 'success' : 'error'}
                                                    onClick={() => handleToggleBlock(branch)}
                                                    sx={{
                                                        textTransform: 'none',
                                                        borderRadius: '10px',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {branch.isBlocked ? 'Activate' : 'Block'}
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
                        <span className="font-semibold text-slate-800">{totalCount}</span> branches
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

            <BranchFormModal
                open={branchModalOpen}
                editingBranch={editingBranch}
                onClose={() => setBranchModalOpen(false)}
                onSuccess={fetchBranches}
            />

            <BranchStaffDrawer
                open={Boolean(staffDrawerBranch)}
                branch={staffDrawerBranch}
                onClose={() => setStaffDrawerBranch(null)}
                onStaffChanged={fetchBranches}
            />

            {isSuperAdmin && (
                <>
                    <DefaultTimingModal
                        open={defaultTimingOpen}
                        onClose={() => setDefaultTimingOpen(false)}
                        onSuccess={fetchBranches}
                    />

                    <BranchTimingModal
                        open={Boolean(timingModalBranch)}
                        branch={timingModalBranch}
                        onClose={() => setTimingModalBranch(null)}
                        onUpdated={fetchBranches}
                    />

                    <BranchFeaturesModal
                        open={Boolean(featuresModalBranch)}
                        branch={featuresModalBranch}
                        onClose={() => setFeaturesModalBranch(null)}
                    />
                </>
            )}
        </div>
    );
};

export default RestaurantsList;
