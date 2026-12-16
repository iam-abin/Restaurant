import React, { useEffect, useState } from 'react';
import {
    Button,
    FormControl,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Select,
    TextField,
} from '@mui/material';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import { createBranchStaffApi, updateBranchStaffApi } from '../../api/apiMethods/restaurant';
import { BranchStaffRole, IBranchStaffItem, UserRole } from '../../types';
import { checkRole, hotToastMessage } from '../../utils';
import { useAppSelector } from '../../redux/hooks';
import { RootState } from '../../redux/store';
import {
    CreateBranchStaffFormSchema,
    createBranchStaffSchema,
    updateBranchStaffSchema,
    validateWithSchema,
} from '../../schema';
import AppDialog from '../common/AppDialog';

interface IBranchStaffModalProps {
    open: boolean;
    branchId: string;
    branchName: string;
    editingStaff: IBranchStaffItem | null;
    defaultRole: BranchStaffRole;
    lockRoleToExecutive?: boolean;
    onClose: () => void;
    onSuccess: () => Promise<void> | void;
}

interface IStaffFormState {
    name: string;
    email: string;
    password: string;
    phone: string;
    role: BranchStaffRole;
}

const INITIAL_STAFF_FORM: IStaffFormState = {
    name: '',
    email: '',
    password: '',
    phone: '',
    role: UserRole.BRANCH_ADMIN,
};

const BranchStaffModal: React.FC<IBranchStaffModalProps> = ({
    open,
    branchId,
    branchName,
    editingStaff,
    defaultRole,
    lockRoleToExecutive = false,
    onClose,
    onSuccess,
}) => {
    const currentUser = useAppSelector((store: RootState) => store.authReducer.authData);
    const isSuperAdmin = checkRole(UserRole.SUPER_ADMIN, currentUser?.role);

    const [form, setForm] = useState<IStaffFormState>(INITIAL_STAFF_FORM);
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [errors, setErrors] = useState<Partial<Record<keyof CreateBranchStaffFormSchema, string>>>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (!open) return;
        setErrors({});
        setShowPassword(false);
        if (editingStaff) {
            setForm({
                name: editingStaff.name,
                email: editingStaff.email,
                password: '',
                phone: editingStaff.phone ? String(editingStaff.phone) : '',
                role:
                    editingStaff.role === UserRole.BRANCH_ADMIN
                        ? UserRole.BRANCH_ADMIN
                        : UserRole.BRANCH_EXECUTIVE,
            });
        } else {
            setForm({
                ...INITIAL_STAFF_FORM,
                role: defaultRole,
            });
        }
    }, [open, editingStaff, defaultRole]);

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        setErrors({});
        const effectiveRole = lockRoleToExecutive ? UserRole.BRANCH_EXECUTIVE : form.role;

        if (editingStaff) {
            const trimmedPassword = form.password.trim();
            const validation = validateWithSchema(updateBranchStaffSchema, {
                name: form.name,
                phone: form.phone,
                role: effectiveRole,
                ...(isSuperAdmin && trimmedPassword ? { password: trimmedPassword } : {}),
            });
            if (!validation.success) {
                setErrors(validation.errors as Partial<Record<keyof CreateBranchStaffFormSchema, string>>);
                return;
            }
            setIsSubmitting(true);
            try {
                const res = await updateBranchStaffApi(branchId, editingStaff._id, {
                    name: validation.data.name,
                    role: validation.data.role,
                    ...(validation.data.phone ? { phone: validation.data.phone } : {}),
                    ...(isSuperAdmin && validation.data.password
                        ? { password: validation.data.password }
                        : {}),
                });
                hotToastMessage(res.message || 'Staff updated successfully', 'success');
                onClose();
                await onSuccess();
            } catch (error: unknown) {
                hotToastMessage((error as Error).message || 'Failed to save staff member', 'error');
            } finally {
                setIsSubmitting(false);
            }
            return;
        }

        const validation = validateWithSchema(createBranchStaffSchema, {
            name: form.name,
            email: form.email,
            password: form.password,
            phone: form.phone,
            role: effectiveRole,
        });
        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof CreateBranchStaffFormSchema, string>>);
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await createBranchStaffApi(branchId, {
                name: validation.data.name,
                email: validation.data.email,
                password: validation.data.password,
                role: validation.data.role,
                ...(validation.data.phone ? { phone: validation.data.phone } : {}),
            });
            hotToastMessage(res.message || 'Staff added successfully', 'success');
            onClose();
            await onSuccess();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to save staff member', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AppDialog
            open={open}
            onClose={onClose}
            disableClose={isSubmitting}
            maxWidth="xs"
            accent="indigo"
            icon={<BadgeOutlinedIcon fontSize="small" />}
            title={editingStaff ? 'Edit Branch Staff' : `Add Staff to ${branchName}`}
            subtitle={
                editingStaff
                    ? 'Update member name, phone, or branch access role'
                    : 'Provision credentials for branch admin or executive staff'
            }
            onSubmit={handleSubmit}
            actions={
                <>
                    <Button
                        onClick={onClose}
                        disabled={isSubmitting}
                        sx={{ textTransform: 'none', color: 'text.secondary', fontWeight: 600 }}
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
                            borderRadius: '10px',
                            px: 2.5,
                        }}
                    >
                        {isSubmitting ? 'Saving...' : editingStaff ? 'Save Changes' : 'Create Staff'}
                    </Button>
                </>
            }
        >
            <div className="space-y-3">
                <TextField
                    fullWidth
                    required
                    margin="dense"
                    size="small"
                    label="Full Name"
                    value={form.name}
                    error={!!errors.name}
                    helperText={errors.name}
                    onChange={(e) => {
                        setForm((prev) => ({ ...prev, name: e.target.value }));
                        if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                    }}
                />
                {!editingStaff && (
                    <>
                        <TextField
                            fullWidth
                            required
                            margin="dense"
                            size="small"
                            type="email"
                            label="Work Email"
                            value={form.email}
                            error={!!errors.email}
                            helperText={errors.email}
                            onChange={(e) => {
                                setForm((prev) => ({ ...prev, email: e.target.value }));
                                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                            }}
                        />
                        <TextField
                            fullWidth
                            required
                            margin="dense"
                            size="small"
                            type="password"
                            label="Initial Password"
                            value={form.password}
                            error={!!errors.password}
                            helperText={errors.password}
                            onChange={(e) => {
                                setForm((prev) => ({ ...prev, password: e.target.value }));
                                if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                            }}
                        />
                    </>
                )}
                <TextField
                    fullWidth
                    margin="dense"
                    size="small"
                    label="Phone (10 digits, optional)"
                    value={form.phone}
                    error={!!errors.phone}
                    helperText={errors.phone}
                    onChange={(e) => {
                        setForm((prev) => ({ ...prev, phone: e.target.value }));
                        if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                />
                {editingStaff && isSuperAdmin && (
                    <TextField
                        fullWidth
                        margin="dense"
                        size="small"
                        type={showPassword ? 'text' : 'password'}
                        label="New Password (optional)"
                        value={form.password}
                        error={!!errors.password}
                        helperText={
                            errors.password ||
                            'Leave blank to keep current password (active sessions will be signed out on change)'
                        }
                        slotProps={{
                            input: {
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton
                                            size="small"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                            edge="end"
                                        >
                                            {showPassword ? (
                                                <VisibilityOffOutlinedIcon fontSize="small" />
                                            ) : (
                                                <VisibilityOutlinedIcon fontSize="small" />
                                            )}
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            },
                        }}
                        onChange={(e) => {
                            setForm((prev) => ({ ...prev, password: e.target.value }));
                            if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                        }}
                    />
                )}
                <FormControl fullWidth size="small" margin="dense">
                    <InputLabel id="branch-staff-role-select-label">Branch Role</InputLabel>
                    <Select
                        labelId="branch-staff-role-select-label"
                        value={lockRoleToExecutive ? UserRole.BRANCH_EXECUTIVE : form.role}
                        label="Branch Role"
                        disabled={lockRoleToExecutive}
                        onChange={(e) =>
                            setForm((prev) => ({
                                ...prev,
                                role: e.target.value as BranchStaffRole,
                            }))
                        }
                    >
                        {!lockRoleToExecutive && (
                            <MenuItem value={UserRole.BRANCH_ADMIN}>Branch Admin (Manager)</MenuItem>
                        )}
                        <MenuItem value={UserRole.BRANCH_EXECUTIVE}>Branch Executive (Staff)</MenuItem>
                    </Select>
                </FormControl>
            </div>
        </AppDialog>
    );
};

export default BranchStaffModal;
