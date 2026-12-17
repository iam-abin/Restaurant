import React, { useEffect, useState } from 'react';
import { Button, IconButton, InputAdornment, TextField } from '@mui/material';
import LockResetOutlinedIcon from '@mui/icons-material/LockResetOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import { updateCompanyUserPasswordApi } from '../../api/apiMethods';
import { ICompanyUserSummary } from '../../types';
import { hotToastMessage } from '../../utils';
import {
    UpdateCompanyUserPasswordFormSchema,
    updateCompanyUserPasswordSchema,
    validateWithSchema,
} from '../../schema';
import AppDialog from '../common/AppDialog';

interface IUpdateCompanyPasswordModalProps {
    targetUser: ICompanyUserSummary | null;
    onClose: () => void;
    onSuccess?: () => void;
}

const UpdateCompanyPasswordModal: React.FC<IUpdateCompanyPasswordModalProps> = ({
    targetUser,
    onClose,
    onSuccess,
}) => {
    const [password, setPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState<string>('');
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [errors, setErrors] = useState<Partial<Record<keyof UpdateCompanyUserPasswordFormSchema, string>>>(
        {},
    );
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (!targetUser) return;
        setPassword('');
        setConfirmPassword('');
        setShowPassword(false);
        setErrors({});
    }, [targetUser]);

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        if (!targetUser) return;
        setErrors({});

        const validation = validateWithSchema(updateCompanyUserPasswordSchema, {
            password,
            confirmPassword,
        });
        if (!validation.success) {
            setErrors(
                validation.errors as Partial<Record<keyof UpdateCompanyUserPasswordFormSchema, string>>,
            );
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await updateCompanyUserPasswordApi(targetUser._id, {
                password: validation.data.password,
            });
            hotToastMessage(res.message || 'Password updated successfully', 'success');
            onClose();
            onSuccess?.();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to update password', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    const toggleVisibilityAdornment = (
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
    );

    return (
        <AppDialog
            open={Boolean(targetUser)}
            onClose={onClose}
            disableClose={isSubmitting}
            maxWidth="xs"
            accent="indigo"
            icon={<LockResetOutlinedIcon fontSize="small" />}
            title="Update Staff Password"
            subtitle={targetUser ? `${targetUser.name} (${targetUser.role})` : undefined}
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
                        {isSubmitting ? 'Updating...' : 'Update Password'}
                    </Button>
                </>
            }
        >
            <div className="space-y-3">
                {targetUser && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs text-slate-600">
                        <p className="font-semibold text-slate-800 truncate">{targetUser.email}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                            Updating the password will sign this user out of all active device sessions.
                        </p>
                    </div>
                )}
                <TextField
                    fullWidth
                    required
                    margin="dense"
                    size="small"
                    type={showPassword ? 'text' : 'password'}
                    label="New Password"
                    value={password}
                    error={!!errors.password}
                    helperText={errors.password}
                    slotProps={{ input: { endAdornment: toggleVisibilityAdornment } }}
                    onChange={(e) => {
                        setPassword(e.target.value);
                        if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                />
                <TextField
                    fullWidth
                    required
                    margin="dense"
                    size="small"
                    type={showPassword ? 'text' : 'password'}
                    label="Confirm New Password"
                    value={confirmPassword}
                    error={!!errors.confirmPassword}
                    helperText={errors.confirmPassword}
                    onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errors.confirmPassword) {
                            setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                        }
                    }}
                />
            </div>
        </AppDialog>
    );
};

export default UpdateCompanyPasswordModal;
