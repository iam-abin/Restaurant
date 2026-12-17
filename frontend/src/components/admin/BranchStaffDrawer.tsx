import React, { useCallback, useEffect, useState } from 'react';
import {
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
    Tab,
    Tabs,
    TextField,
    Tooltip,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import { getBranchStaffApi, toggleBranchStaffBlockApi } from '../../api/apiMethods/restaurant';
import {
    BranchStaffRole,
    IAdminSessionTargetUser,
    IBranchListItem,
    IBranchStaffItem,
    UserRole,
} from '../../types';
import { checkRole, hotToastMessage } from '../../utils';
import { useAppSelector } from '../../redux/hooks';
import { useConfirmationContext } from '../../context/confirmationContext';
import BranchStaffModal from './BranchStaffModal';
import TableRowsSkeleton from '../shimmer/TableRowsSkeleton';
import ActiveSessionsModal from '../modal/ActiveSessionsModal';

interface IBranchStaffDrawerProps {
    open: boolean;
    branch: IBranchListItem | null;
    onClose: () => void;
    onStaffChanged: () => void;
}

const BranchStaffDrawer: React.FC<IBranchStaffDrawerProps> = ({ open, branch, onClose, onStaffChanged }) => {
    const { showConfirmation } = useConfirmationContext();
    const authUser = useAppSelector((store) => store.authReducer.authData);
    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, authUser?.role);
    const [staff, setStaff] = useState<IBranchStaffItem[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [roleFilter, setRoleFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(5);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);
    const [counts, setCounts] = useState<{ branchAdmins: number; branchExecutives: number }>({
        branchAdmins: 0,
        branchExecutives: 0,
    });

    const [staffModalOpen, setStaffModalOpen] = useState<boolean>(false);
    const [editingStaff, setEditingStaff] = useState<IBranchStaffItem | null>(null);
    const [sessionTargetUser, setSessionTargetUser] = useState<IAdminSessionTargetUser | null>(null);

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
            setRoleFilter('');
            setSearch('');
            setDebouncedSearch('');
        }
    }, [open, branch?._id]);

    const fetchStaff = useCallback(async () => {
        if (!open || !branch?._id) return;
        setIsLoading(true);
        try {
            const res = await getBranchStaffApi(branch._id, {
                page,
                limit,
                search: debouncedSearch || undefined,
                role: roleFilter || undefined,
            });
            if (res.data) {
                setStaff(res.data.staff ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
                setTotalCount(res.data.totalCount ?? 0);
                setCounts(res.data.counts ?? { branchAdmins: 0, branchExecutives: 0 });
            }
        } catch {
            setStaff([]);
            setTotalCount(0);
            setCounts({ branchAdmins: 0, branchExecutives: 0 });
        } finally {
            setIsLoading(false);
        }
    }, [open, branch?._id, page, limit, debouncedSearch, roleFilter]);

    useEffect(() => {
        fetchStaff();
    }, [fetchStaff]);

    const handleToggleBlock = (member: IBranchStaffItem): void => {
        if (!branch?._id) return;
        showConfirmation({
            title: `${member.isBlocked ? 'Unblock' : 'Block'} ${member.name}?`,
            description: `This ${member.role} account belongs to ${branch.name}.`,
            okayText: member.isBlocked ? 'Unblock' : 'Block',
            closeText: 'Cancel',
            onAgree: async () => {
                try {
                    const res = await toggleBranchStaffBlockApi(branch._id, member._id);
                    hotToastMessage(res.message || 'Status updated', 'success');
                    await fetchStaff();
                    onStaffChanged();
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to update staff status', 'error');
                }
            },
        });
    };

    const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalCount);
    const defaultRole: BranchStaffRole =
        roleFilter === UserRole.BRANCH_EXECUTIVE ? UserRole.BRANCH_EXECUTIVE : UserRole.BRANCH_ADMIN;

    return (
        <>
            <Drawer
                anchor="right"
                open={open}
                onClose={onClose}
                PaperProps={{
                    sx: {
                        width: { xs: '100%', sm: 680, lg: 820 },
                        backgroundColor: (theme) => (theme.palette.mode === 'dark' ? '#0b1120' : '#f8fafc'),
                    },
                }}
            >
                {branch && (
                    <div className="flex flex-col h-full">
                        {/* Branch Header Banner */}
                        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 border-b border-slate-800">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex items-start gap-3.5 min-w-0">
                                    <div className="w-12 h-12 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0 overflow-hidden">
                                        {branch.imageUrl ? (
                                            <img
                                                src={branch.imageUrl}
                                                alt={branch.name}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <StorefrontOutlinedIcon className="text-indigo-300" />
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="text-xl font-bold truncate">{branch.name}</h2>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                                    branch.isBlocked
                                                        ? 'bg-rose-500/20 text-rose-200 border-rose-400/30'
                                                        : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                                                }`}
                                            >
                                                {branch.isBlocked ? 'Blocked' : 'Active Branch'}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-300 mt-1 flex items-center gap-1 truncate">
                                            <LocationOnOutlinedIcon sx={{ fontSize: 14 }} />
                                            {branch.addressId
                                                ? `${branch.addressId.address}, ${branch.addressId.city}, ${branch.addressId.country}`
                                                : 'No address set'}
                                        </p>
                                    </div>
                                </div>

                                <IconButton
                                    onClick={onClose}
                                    size="small"
                                    sx={{
                                        color: '#cbd5e1',
                                        '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' },
                                    }}
                                    aria-label="Close branch staff drawer"
                                >
                                    <CloseIcon fontSize="small" />
                                </IconButton>
                            </div>

                            <div className="grid grid-cols-3 gap-3 mt-5">
                                <div className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                                    <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                        Branch Admins
                                    </p>
                                    <p className="text-xl font-bold mt-0.5">{counts.branchAdmins}</p>
                                </div>
                                <div className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                                    <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                        Executives
                                    </p>
                                    <p className="text-xl font-bold mt-0.5">{counts.branchExecutives}</p>
                                </div>
                                <div className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2.5">
                                    <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                                        Total Staff
                                    </p>
                                    <p className="text-xl font-bold mt-0.5">
                                        {counts.branchAdmins + counts.branchExecutives}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Staff Controls */}
                        <div className="p-5 sm:p-6 space-y-4 flex-1 overflow-y-auto">
                            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <Tabs
                                    value={roleFilter}
                                    onChange={(_e, next: string) => {
                                        setRoleFilter(next);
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
                                    <Tab value="" label="All Branch Staff" />
                                    <Tab value={UserRole.BRANCH_ADMIN} label="Branch Admins" />
                                    <Tab value={UserRole.BRANCH_EXECUTIVE} label="Branch Executives" />
                                </Tabs>

                                <Button
                                    variant="contained"
                                    size="small"
                                    startIcon={<PersonAddAlt1OutlinedIcon />}
                                    onClick={() => {
                                        setEditingStaff(null);
                                        setStaffModalOpen(true);
                                    }}
                                    sx={{
                                        backgroundColor: '#4f46e5',
                                        '&:hover': { backgroundColor: '#4338ca' },
                                        textTransform: 'none',
                                        fontWeight: 600,
                                        borderRadius: '10px',
                                        my: 1,
                                    }}
                                >
                                    Add Branch Staff
                                </Button>
                            </div>

                            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <TextField
                                    size="small"
                                    placeholder="Search branch staff by name or email..."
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
                                    <InputLabel id="branch-staff-limit-label">Per Page</InputLabel>
                                    <Select
                                        labelId="branch-staff-limit-label"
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

                            {/* Paginated Staff Table */}
                            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                                {isLoading ? (
                                    <TableRowsSkeleton
                                        compact
                                        rows={Math.min(limit, 5)}
                                        columns={4}
                                        hasAvatar={false}
                                    />
                                ) : staff.length === 0 ? (
                                    <div className="p-10 text-center text-sm text-slate-500">
                                        No staff members found under this branch. Click &ldquo;Add Branch
                                        Staff&rdquo; to assign a Branch Admin or Executive.
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                                    <th className="py-3 px-4">Staff Member</th>
                                                    <th className="py-3 px-3">Role</th>
                                                    <th className="py-3 px-3">Phone</th>
                                                    <th className="py-3 px-3">Status</th>
                                                    <th className="py-3 px-4 text-right">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 text-sm">
                                                {staff.map((member) => (
                                                    <tr
                                                        key={member._id}
                                                        className="hover:bg-slate-50/70 transition-colors"
                                                    >
                                                        <td className="py-3 px-4">
                                                            <p className="font-semibold text-slate-900">
                                                                {member.name}
                                                            </p>
                                                            <p className="text-xs text-slate-500">
                                                                {member.email}
                                                            </p>
                                                        </td>
                                                        <td className="py-3 px-3">
                                                            <span
                                                                className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                                                    member.role === UserRole.BRANCH_ADMIN
                                                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                                                        : 'bg-amber-50 text-amber-700 border-amber-200'
                                                                }`}
                                                            >
                                                                {member.role}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-3 text-slate-600">
                                                            {member.phone ?? '—'}
                                                        </td>
                                                        <td className="py-3 px-3">
                                                            <Chip
                                                                size="small"
                                                                label={
                                                                    member.isBlocked ? 'Blocked' : 'Active'
                                                                }
                                                                color={member.isBlocked ? 'error' : 'success'}
                                                                variant="outlined"
                                                            />
                                                        </td>
                                                        <td className="py-3 px-4 text-right">
                                                            <div className="inline-flex items-center gap-1.5">
                                                                <Tooltip title="Edit staff member">
                                                                    <IconButton
                                                                        size="small"
                                                                        onClick={() => {
                                                                            setEditingStaff(member);
                                                                            setStaffModalOpen(true);
                                                                        }}
                                                                        sx={{
                                                                            color: '#475569',
                                                                            border: '1px solid #e2e8f0',
                                                                            borderRadius: '8px',
                                                                        }}
                                                                    >
                                                                        <EditOutlinedIcon
                                                                            sx={{ fontSize: 16 }}
                                                                        />
                                                                    </IconButton>
                                                                </Tooltip>
                                                                {isSuperAdmin && (
                                                                    <Tooltip title="Manage active device sessions">
                                                                        <IconButton
                                                                            size="small"
                                                                            onClick={() =>
                                                                                setSessionTargetUser({
                                                                                    _id: member._id,
                                                                                    name: member.name,
                                                                                    email: member.email,
                                                                                    role: member.role,
                                                                                })
                                                                            }
                                                                            sx={{
                                                                                color: '#4f46e5',
                                                                                border: '1px solid #e2e8f0',
                                                                                borderRadius: '8px',
                                                                            }}
                                                                        >
                                                                            <DevicesOutlinedIcon
                                                                                sx={{ fontSize: 16 }}
                                                                            />
                                                                        </IconButton>
                                                                    </Tooltip>
                                                                )}
                                                                <Button
                                                                    size="small"
                                                                    variant="contained"
                                                                    color={
                                                                        member.isBlocked ? 'success' : 'error'
                                                                    }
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

                                {/* Backend Pagination Footer */}
                                <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <p className="text-xs text-slate-500">
                                        Showing{' '}
                                        <span className="font-semibold text-slate-800">{startItem}</span>–
                                        <span className="font-semibold text-slate-800">{endItem}</span> of{' '}
                                        <span className="font-semibold text-slate-800">{totalCount}</span>{' '}
                                        staff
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

            {branch && (
                <BranchStaffModal
                    open={staffModalOpen}
                    branchId={branch._id}
                    branchName={branch.name}
                    editingStaff={editingStaff}
                    defaultRole={defaultRole}
                    onClose={() => setStaffModalOpen(false)}
                    onSuccess={async () => {
                        await fetchStaff();
                        onStaffChanged();
                    }}
                />
            )}
            {isSuperAdmin && (
                <ActiveSessionsModal
                    isOpen={Boolean(sessionTargetUser)}
                    targetUser={sessionTargetUser}
                    onClose={() => setSessionTargetUser(null)}
                />
            )}
        </>
    );
};

export default BranchStaffDrawer;
