import React, { useEffect, useState } from 'react';
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    TextField,
} from '@mui/material';
import { createBranchStaffApi, updateBranchStaffApi } from '../../api/apiMethods/restaurant';
import { BranchStaffRole, IBranchStaffItem, UserRole } from '../../types';
import { hotToastMessage } from '../../utils';
import {
    CreateBranchStaffFormSchema,
    createBranchStaffSchema,
    updateBranchStaffSchema,
    validateWithSchema,
} from '../../schema';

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
    const [form, setForm] = useState<IStaffFormState>(INITIAL_STAFF_FORM);
    const [errors, setErrors] = useState<Partial<Record<keyof CreateBranchStaffFormSchema, string>>>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (!open) return;
        setErrors({});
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
            const validation = validateWithSchema(updateBranchStaffSchema, {
                name: form.name,
                phone: form.phone,
                role: effectiveRole,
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
        <Dialog
            open={open}
            onClose={() => !isSubmitting && onClose()}
            fullWidth
            maxWidth="xs"
            PaperProps={{ sx: { borderRadius: '16px' } }}
        >
            <form noValidate onSubmit={handleSubmit}>
                <DialogTitle sx={{ fontWeight: 700 }}>
                    {editingStaff ? 'Edit Branch Staff' : `Add Staff to ${branchName}`}
                </DialogTitle>
                <DialogContent className="space-y-3 pt-2">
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
                                    if (errors.password)
                                        setErrors((prev) => ({ ...prev, password: undefined }));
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
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={onClose} disabled={isSubmitting} sx={{ textTransform: 'none' }}>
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
                        {isSubmitting ? 'Saving...' : editingStaff ? 'Save Changes' : 'Create Staff'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

export default BranchStaffModal;
