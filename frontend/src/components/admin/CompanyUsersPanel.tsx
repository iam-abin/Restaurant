import { useCallback, useEffect, useState } from 'react';
import {
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    InputAdornment,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    TextField,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import LockResetOutlinedIcon from '@mui/icons-material/LockResetOutlined';
import { blockUnblockUserApi, createCompanyUserApi, getCompanyUsersApi } from '../../api/apiMethods';
import {
    CompanyStaffRole,
    IAdminSessionTargetUser,
    ICompanyUserSummary,
    ICreateCompanyUserPayload,
    IUser,
    UserRole,
} from '../../types';
import { checkRole, hotToastMessage } from '../../utils';
import { CreateCompanyUserFormSchema, createCompanyUserSchema, validateWithSchema } from '../../schema';
import { useAppSelector } from '../../redux/hooks';
import { RootState } from '../../redux/store';
import ApiErrorState from '../common/ApiErrorState';
import TableRowsSkeleton from '../shimmer/TableRowsSkeleton';
import ActiveSessionsModal from '../modal/ActiveSessionsModal';
import UpdateCompanyPasswordModal from './UpdateCompanyPasswordModal';
import { useConfirmationContext } from '../../context/confirmationContext';

interface ICompanyUsersPanelProps {
    onCompanyUserCreated?: () => void;
    onInspectUserPermissions?: (userId: string) => void;
}

const ASSIGNABLE_ROLES: { value: CompanyStaffRole; label: string }[] = [
    { value: UserRole.ADMIN, label: 'Admin (Platform Manager)' },
    { value: UserRole.BRANCH_ADMIN, label: 'Branch Admin' },
    { value: UserRole.BRANCH_EXECUTIVE, label: 'Branch Executive' },
];

const INITIAL_FORM: ICreateCompanyUserPayload = {
    name: '',
    email: '',
    password: '',
    phone: '',
    role: UserRole.ADMIN,
};

const CompanyUsersPanel: React.FC<ICompanyUsersPanelProps> = ({
    onCompanyUserCreated,
    onInspectUserPermissions,
}) => {
    const { showConfirmation } = useConfirmationContext();
    const currentUser = useAppSelector((store: RootState) => store.authReducer.authData);
    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, currentUser?.role);
    const [companyUsers, setCompanyUsers] = useState<ICompanyUserSummary[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [roleFilter, setRoleFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(10);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);

    const [modalOpen, setModalOpen] = useState<boolean>(false);
    const [sessionTargetUser, setSessionTargetUser] = useState<IAdminSessionTargetUser | null>(null);
    const [passwordTargetUser, setPasswordTargetUser] = useState<ICompanyUserSummary | null>(null);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [form, setForm] = useState<ICreateCompanyUserPayload>(INITIAL_FORM);
    const [formErrors, setFormErrors] = useState<Partial<Record<keyof CreateCompanyUserFormSchema, string>>>(
        {},
    );

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchCompanyUsers = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const res = await getCompanyUsersApi({
                search: debouncedSearch || undefined,
                role: roleFilter || undefined,
                page,
                limit,
            });
            setCompanyUsers(res.data?.companyUsers ?? []);
            setTotalPages(Math.max(res.data?.numberOfPages || 1, 1));
            setTotalCount(res.data?.totalCount ?? 0);
        } catch (error: unknown) {
            setLoadError((error as Error).message || 'Something went wrong');
            setCompanyUsers([]);
            setTotalCount(0);
        } finally {
            setIsLoading(false);
        }
    }, [debouncedSearch, roleFilter, page, limit]);

    useEffect(() => {
        fetchCompanyUsers();
    }, [fetchCompanyUsers]);

    const handleCreateSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        setFormErrors({});

        const validation = validateWithSchema(createCompanyUserSchema, form);
        if (!validation.success) {
            setFormErrors(validation.errors as Partial<Record<keyof CreateCompanyUserFormSchema, string>>);
            return;
        }

        const data = validation.data;
        setIsSubmitting(true);
        try {
            const payload: ICreateCompanyUserPayload = {
                name: data.name,
                email: data.email,
                password: data.password,
                role: data.role,
                ...(data.phone ? { phone: data.phone } : {}),
            };
            const res = await createCompanyUserApi(payload);
            hotToastMessage(res.message || 'Company staff created successfully', 'success');
            setModalOpen(false);
            setForm(INITIAL_FORM);
            setFormErrors({});
            await fetchCompanyUsers();
            onCompanyUserCreated?.();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to create company staff', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleToggleBlock = (staff: ICompanyUserSummary): void => {
        showConfirmation({
            title: `${staff.isBlocked ? 'Unblock' : 'Block'} ${staff.name}?`,
            description: 'This updates whether this company account can sign in.',
            okayText: staff.isBlocked ? 'Unblock' : 'Block',
            closeText: 'Cancel',
            onAgree: async () => {
                try {
                    const res = await blockUnblockUserApi(staff._id);
                    const updated = res?.data as IUser | undefined;
                    setCompanyUsers((prev) =>
                        prev.map((item) =>
                            item._id === staff._id
                                ? { ...item, isBlocked: updated?.isBlocked ?? !staff.isBlocked }
                                : item,
                        ),
                    );
                    hotToastMessage(res?.message || 'Status updated', 'success');
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to update status', 'error');
                }
            },
        });
    };

    const handleFormChange = (field: keyof CreateCompanyUserFormSchema, value: string): void => {
        setForm((prev) => ({ ...prev, [field]: value }));
        if (formErrors[field]) setFormErrors((prev) => ({ ...prev, [field]: undefined }));
    };

    const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalCount);

    return (
        <div className="space-y-5">
            {/* Toolbar */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row gap-3 flex-1">
                    <TextField
                        size="small"
                        placeholder="Search staff by name or email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        sx={{ minWidth: 230 }}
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
                    <FormControl size="small" sx={{ minWidth: 180 }}>
                        <InputLabel id="company-role-filter-label">Role Filter</InputLabel>
                        <Select
                            labelId="company-role-filter-label"
                            value={roleFilter}
                            label="Role Filter"
                            onChange={(e) => {
                                setRoleFilter(e.target.value);
                                setPage(1);
                            }}
                        >
                            <MenuItem value="">All Company Roles</MenuItem>
                            <MenuItem value={UserRole.SUPER_ADMIN}>superAdmin</MenuItem>
                            <MenuItem value={UserRole.ADMIN}>admin</MenuItem>
                            <MenuItem value={UserRole.BRANCH_ADMIN}>branchAdmin</MenuItem>
                            <MenuItem value={UserRole.BRANCH_EXECUTIVE}>branchExecutive</MenuItem>
                        </Select>
                    </FormControl>
                    <FormControl size="small" sx={{ minWidth: 115 }}>
                        <InputLabel id="company-limit-label">Per Page</InputLabel>
                        <Select
                            labelId="company-limit-label"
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

                <Button
                    variant="contained"
                    startIcon={<PersonAddAlt1OutlinedIcon />}
                    onClick={() => setModalOpen(true)}
                    sx={{
                        backgroundColor: '#4f46e5',
                        '&:hover': { backgroundColor: '#4338ca' },
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '10px',
                        px: 2.5,
                    }}
                >
                    Add Company Staff
                </Button>
            </div>

            {/* Staff Table Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                {isLoading ? (
                    <TableRowsSkeleton rows={Math.min(limit, 6)} columns={5} hasAvatar={false} />
                ) : loadError ? (
                    <ApiErrorState message={loadError} onRetry={fetchCompanyUsers} />
                ) : companyUsers.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        No company staff accounts matched the current filter.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Staff Member</th>
                                    <th className="py-3.5 px-4">Role</th>
                                    <th className="py-3.5 px-4">Phone</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {companyUsers.map((staff) => (
                                    <tr key={staff._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-3.5 px-5">
                                            <p className="font-semibold text-slate-900">{staff.name}</p>
                                            <p className="text-xs text-slate-500">{staff.email}</p>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                {staff.role}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-slate-600">
                                            {staff.phone ? staff.phone : '—'}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <Chip
                                                size="small"
                                                label={staff.isBlocked ? 'Blocked' : 'Active'}
                                                color={staff.isBlocked ? 'error' : 'success'}
                                                variant="outlined"
                                            />
                                        </td>
                                        <td className="py-3.5 px-5 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                {onInspectUserPermissions && (
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        onClick={() => onInspectUserPermissions(staff._id)}
                                                        sx={{ textTransform: 'none', borderRadius: '8px' }}
                                                    >
                                                        Permissions
                                                    </Button>
                                                )}
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={<DevicesOutlinedIcon sx={{ fontSize: 16 }} />}
                                                    onClick={() =>
                                                        setSessionTargetUser({
                                                            _id: staff._id,
                                                            name: staff.name,
                                                            email: staff.email,
                                                            role: staff.role,
                                                        })
                                                    }
                                                    sx={{ textTransform: 'none', borderRadius: '8px' }}
                                                >
                                                    Sessions
                                                </Button>
                                                {isSuperAdmin && staff.role !== UserRole.SUPER_ADMIN && (
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        startIcon={
                                                            <LockResetOutlinedIcon sx={{ fontSize: 16 }} />
                                                        }
                                                        onClick={() => setPasswordTargetUser(staff)}
                                                        sx={{ textTransform: 'none', borderRadius: '8px' }}
                                                    >
                                                        Password
                                                    </Button>
                                                )}
                                                {staff.role !== UserRole.SUPER_ADMIN && (
                                                    <Button
                                                        size="small"
                                                        variant="contained"
                                                        color={staff.isBlocked ? 'success' : 'error'}
                                                        onClick={() => handleToggleBlock(staff)}
                                                        sx={{ textTransform: 'none', borderRadius: '8px' }}
                                                    >
                                                        {staff.isBlocked ? 'Unblock' : 'Block'}
                                                    </Button>
                                                )}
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
                        <span className="font-semibold text-slate-800">{totalCount}</span> staff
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

            {/* Create Company Staff Dialog */}
            <Dialog
                open={modalOpen}
                onClose={() => !isSubmitting && setModalOpen(false)}
                fullWidth
                maxWidth="xs"
            >
                <form noValidate onSubmit={handleCreateSubmit}>
                    <DialogTitle sx={{ fontWeight: 700 }}>Create Company Staff</DialogTitle>
                    <DialogContent className="space-y-4 pt-2">
                        <TextField
                            fullWidth
                            required
                            margin="dense"
                            size="small"
                            label="Full Name"
                            value={form.name}
                            error={!!formErrors.name}
                            helperText={formErrors.name}
                            onChange={(e) => handleFormChange('name', e.target.value)}
                        />
                        <TextField
                            fullWidth
                            required
                            margin="dense"
                            size="small"
                            type="email"
                            label="Work Email"
                            value={form.email}
                            error={!!formErrors.email}
                            helperText={formErrors.email}
                            onChange={(e) => handleFormChange('email', e.target.value)}
                        />
                        <TextField
                            fullWidth
                            required
                            margin="dense"
                            size="small"
                            type="password"
                            label="Password"
                            value={form.password}
                            error={!!formErrors.password}
                            helperText={formErrors.password}
                            onChange={(e) => handleFormChange('password', e.target.value)}
                        />
                        <TextField
                            fullWidth
                            margin="dense"
                            size="small"
                            label="Phone (10 digits, optional)"
                            value={form.phone ?? ''}
                            error={!!formErrors.phone}
                            helperText={formErrors.phone}
                            onChange={(e) => handleFormChange('phone', e.target.value)}
                        />
                        <FormControl fullWidth size="small" margin="dense">
                            <InputLabel id="new-staff-role-label">Assigned Role</InputLabel>
                            <Select
                                labelId="new-staff-role-label"
                                value={form.role}
                                label="Assigned Role"
                                onChange={(e) =>
                                    setForm((prev) => ({ ...prev, role: e.target.value as CompanyStaffRole }))
                                }
                            >
                                {ASSIGNABLE_ROLES.map((r) => (
                                    <MenuItem key={r.value} value={r.value}>
                                        {r.label}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </DialogContent>
                    <DialogActions sx={{ px: 3, pb: 2.5 }}>
                        <Button
                            onClick={() => setModalOpen(false)}
                            disabled={isSubmitting}
                            sx={{ textTransform: 'none' }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="contained"
                            disabled={isSubmitting}
                            sx={{
                                backgroundColor: '#4f46e5',
                                '&:hover': { backgroundColor: '#4338ca' },
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: '8px',
                            }}
                        >
                            {isSubmitting ? 'Creating...' : 'Create Staff'}
                        </Button>
                    </DialogActions>
                </form>
            </Dialog>
            <ActiveSessionsModal
                isOpen={Boolean(sessionTargetUser)}
                targetUser={sessionTargetUser}
                onClose={() => setSessionTargetUser(null)}
            />
            <UpdateCompanyPasswordModal
                targetUser={passwordTargetUser}
                onClose={() => setPasswordTargetUser(null)}
            />
        </div>
    );
};

export default CompanyUsersPanel;
