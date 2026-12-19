import { useState } from 'react';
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
import { createCompanyUserApi } from '../../api/apiMethods';
import { CompanyStaffRole, ICreateCompanyUserPayload, UserRole } from '../../types';
import { hotToastMessage } from '../../utils';
import { CreateCompanyUserFormSchema, createCompanyUserSchema, validateWithSchema } from '../../schema';

interface CreateCompanyStaffModalProps {
    isOpen: boolean;
    onClose: () => void;
    onCreated: () => Promise<void>;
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

const CreateCompanyStaffModal: React.FC<CreateCompanyStaffModalProps> = ({ isOpen, onClose, onCreated }) => {
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [form, setForm] = useState<ICreateCompanyUserPayload>(INITIAL_FORM);
    const [formErrors, setFormErrors] = useState<Partial<Record<keyof CreateCompanyUserFormSchema, string>>>(
        {},
    );

    const handleFormChange = (field: keyof CreateCompanyUserFormSchema, value: string): void => {
        setForm((prev) => ({ ...prev, [field]: value }));
        if (formErrors[field]) setFormErrors((prev) => ({ ...prev, [field]: undefined }));
    };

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
            setForm(INITIAL_FORM);
            setFormErrors({});
            onClose();
            await onCreated();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to create company staff', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={isOpen} onClose={() => !isSubmitting && onClose()} fullWidth maxWidth="xs">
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
                        {isSubmitting ? 'Creating...' : 'Create Staff'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

export default CreateCompanyStaffModal;
