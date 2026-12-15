import { useCallback, useEffect, useState } from 'react';
import {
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
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { getBranchStaffApi, toggleBranchStaffBlockApi } from '../../api/apiMethods/restaurant';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { fetchMyRestaurant } from '../../redux/thunk/restaurantThunk';
import { IBranchStaffItem, UserRole } from '../../types';
import { hotToastMessage } from '../../utils';
import { useConfirmationContext } from '../../context/confirmationContext';
import BranchStaffModal from '../../components/admin/BranchStaffModal';
import ApiErrorState from '../../components/common/ApiErrorState';
import TableRowsSkeleton from '../../components/shimmer/TableRowsSkeleton';

const BranchStaffList: React.FC = () => {
    const dispatch = useAppDispatch();
    const { showConfirmation } = useConfirmationContext();
    const {
        restaurantData,
        status: restaurantStatus,
        error: restaurantError,
    } = useAppSelector((state) => state.restaurantReducer);
    const restaurant = restaurantData?.restaurant;
    const branchId = restaurant?._id ?? '';
    const branchName = restaurant?.name || restaurant?.ownerId?.name || 'Your Branch';

    const [staff, setStaff] = useState<IBranchStaffItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(10);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);

    const [modalOpen, setModalOpen] = useState<boolean>(false);
    const [editingStaff, setEditingStaff] = useState<IBranchStaffItem | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchExecutives = useCallback(async () => {
        if (!branchId) {
            setIsLoading(restaurantStatus === 'loading');
            return;
        }
        setIsLoading(true);
        setLoadError(null);
        try {
            const res = await getBranchStaffApi(branchId, {
                page,
                limit,
                search: debouncedSearch || undefined,
                role: UserRole.BRANCH_EXECUTIVE,
            });
            if (res.data) {
                setStaff(res.data.staff ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
                setTotalCount(res.data.totalCount ?? 0);
            }
        } catch (error: unknown) {
            setLoadError((error as Error).message || 'Something went wrong');
            setStaff([]);
            setTotalCount(0);
        } finally {
            setIsLoading(false);
        }
    }, [branchId, restaurantStatus, page, limit, debouncedSearch]);

    useEffect(() => {
        fetchExecutives();
    }, [fetchExecutives]);

    const effectiveError =
        loadError ||
        (!branchId && restaurantStatus === 'failed'
            ? restaurantError || 'Unable to load branch details.'
            : null);
    const effectiveLoading = isLoading || (!branchId && restaurantStatus === 'loading');

    const handleRetry = (): void => {
        if (branchId) {
            fetchExecutives();
        } else {
            dispatch(fetchMyRestaurant());
        }
    };

    const handleToggleBlock = (member: IBranchStaffItem): void => {
        if (!branchId) return;
        showConfirmation({
            title: `${member.isBlocked ? 'Unblock' : 'Block'} ${member.name}?`,
            description: 'This controls whether this executive can sign in to manage orders.',
            okayText: member.isBlocked ? 'Unblock' : 'Block',
            closeText: 'Cancel',
            onAgree: async () => {
                try {
                    const res = await toggleBranchStaffBlockApi(branchId, member._id);
                    hotToastMessage(res.message || 'Status updated', 'success');
                    await fetchExecutives();
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to update status', 'error');
                }
            },
        });
    };

    const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalCount);

    return (
        <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-slate-900">Branch Executives — {branchName}</h2>
                    <p className="text-xs text-slate-500 mt-1">
                        Add and manage executive staff handling order preparation and availability at your
                        branch.
                    </p>
                </div>
                <Button
                    variant="contained"
                    startIcon={<PersonAddAlt1OutlinedIcon />}
                    onClick={() => {
                        setEditingStaff(null);
                        setModalOpen(true);
                    }}
                    disabled={!branchId}
                    sx={{
                        backgroundColor: '#059669',
                        '&:hover': { backgroundColor: '#047857' },
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '10px',
                        px: 2.5,
                    }}
                >
                    Add Branch Executive
                </Button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <TextField
                    size="small"
                    placeholder="Search executives by name or email..."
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
                    <InputLabel id="exec-limit-label">Per Page</InputLabel>
                    <Select
                        labelId="exec-limit-label"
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
                {effectiveLoading ? (
                    <TableRowsSkeleton rows={Math.min(limit, 6)} columns={4} hasAvatar={false} />
                ) : effectiveError ? (
                    <ApiErrorState message={effectiveError} onRetry={handleRetry} />
                ) : staff.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        No branch executives assigned yet.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Executive</th>
                                    <th className="py-3.5 px-4">Phone</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {staff.map((member) => (
                                    <tr key={member._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-3.5 px-5">
                                            <p className="font-semibold text-slate-900">{member.name}</p>
                                            <p className="text-xs text-slate-500">{member.email}</p>
                                        </td>
                                        <td className="py-3.5 px-4 text-slate-600">{member.phone ?? '—'}</td>
                                        <td className="py-3.5 px-4">
                                            <Chip
                                                size="small"
                                                label={member.isBlocked ? 'Blocked' : 'Active'}
                                                color={member.isBlocked ? 'error' : 'success'}
                                                variant="outlined"
                                            />
                                        </td>
                                        <td className="py-3.5 px-5 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                <Tooltip title="Edit executive">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => {
                                                            setEditingStaff(member);
                                                            setModalOpen(true);
                                                        }}
                                                        sx={{
                                                            color: '#475569',
                                                            border: '1px solid #e2e8f0',
                                                            borderRadius: '8px',
                                                        }}
                                                    >
                                                        <EditOutlinedIcon sx={{ fontSize: 16 }} />
                                                    </IconButton>
                                                </Tooltip>
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color={member.isBlocked ? 'success' : 'error'}
                                                    onClick={() => handleToggleBlock(member)}
                                                    sx={{
                                                        textTransform: 'none',
                                                        borderRadius: '8px',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {member.isBlocked ? 'Unblock' : 'Block'}
                                                </Button>
                                            </div>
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
                        <span className="font-semibold text-slate-800">{totalCount}</span> executives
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

            {branchId && (
                <BranchStaffModal
                    open={modalOpen}
                    branchId={branchId}
                    branchName={branchName}
                    editingStaff={editingStaff}
                    defaultRole={UserRole.BRANCH_EXECUTIVE}
                    lockRoleToExecutive={true}
                    onClose={() => setModalOpen(false)}
                    onSuccess={fetchExecutives}
                />
            )}
        </div>
    );
};

export default BranchStaffList;
