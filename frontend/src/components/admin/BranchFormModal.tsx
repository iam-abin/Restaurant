import React, { useEffect, useState } from 'react';
import { Avatar, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import { createBranchApi, updateBranchApi } from '../../api/apiMethods/restaurant';
import { IBranchListItem } from '../../types';
import { hotToastMessage, IDetectedLocation } from '../../utils';
import { BranchFormSchema, branchFormSchema, validateWithSchema } from '../../schema';
import DetectLocationButton from '../common/DetectLocationButton';

interface IBranchFormModalProps {
    open: boolean;
    editingBranch: IBranchListItem | null;
    onClose: () => void;
    onSuccess: () => void;
}

interface IBranchFormState {
    name: string;
    phone: string;
    address: string;
    city: string;
    country: string;
    deliveryTime: string;
}

const INITIAL_STATE: IBranchFormState = {
    name: '',
    phone: '',
    address: '',
    city: '',
    country: '',
    deliveryTime: '30',
};

const BranchFormModal: React.FC<IBranchFormModalProps> = ({ open, editingBranch, onClose, onSuccess }) => {
    const [form, setForm] = useState<IBranchFormState>(INITIAL_STATE);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string>('');
    const [errors, setErrors] = useState<Partial<Record<keyof BranchFormSchema, string>>>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (!open) return;
        setErrors({});
        if (editingBranch) {
            setForm({
                name: editingBranch.name || '',
                phone: editingBranch.phone ? String(editingBranch.phone) : '',
                address: editingBranch.addressId?.address || '',
                city: editingBranch.addressId?.city || '',
                country: editingBranch.addressId?.country || '',
                deliveryTime: editingBranch.deliveryTime ? String(editingBranch.deliveryTime) : '30',
            });
            setPreviewUrl(editingBranch.imageUrl || '');
        } else {
            setForm(INITIAL_STATE);
            setPreviewUrl('');
        }
        setImageFile(null);
    }, [open, editingBranch]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
        const file = e.target.files?.[0];
        if (!file) return;
        setImageFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        if (errors.image) setErrors((prev) => ({ ...prev, image: undefined }));
    };

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        setErrors({});

        const validation = validateWithSchema(branchFormSchema, {
            ...form,
            image: imageFile ?? undefined,
        });
        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof BranchFormSchema, string>>);
            return;
        }

        const data = validation.data;
        const payload = new FormData();
        payload.append('name', data.name);
        payload.append('address', data.address);
        payload.append('city', data.city);
        payload.append('country', data.country);
        if (data.deliveryTime !== undefined) {
            payload.append('deliveryTime', String(data.deliveryTime));
        }
        if (data.phone) {
            payload.append('phone', data.phone);
        }
        if (data.image) {
            payload.append('image', data.image);
        }

        setIsSubmitting(true);
        try {
            const res = editingBranch
                ? await updateBranchApi(editingBranch._id, payload)
                : await createBranchApi(payload);
            hotToastMessage(
                res.message || `Branch ${editingBranch ? 'updated' : 'created'} successfully`,
                'success',
            );
            onSuccess();
            onClose();
        } catch (error: unknown) {
            hotToastMessage(
                (error as Error).message || `Failed to ${editingBranch ? 'update' : 'create'} branch`,
                'error',
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={() => !isSubmitting && onClose()}
            fullWidth
            maxWidth="sm"
            PaperProps={{ sx: { borderRadius: '18px' } }}
        >
            <form noValidate onSubmit={handleSubmit}>
                <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
                    {editingBranch ? 'Edit Branch Details' : 'Create New Branch'}
                </DialogTitle>
                <DialogContent dividers className="space-y-4">
                    <div className="flex items-center gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <Avatar
                            src={previewUrl || undefined}
                            variant="rounded"
                            sx={{ width: 64, height: 64, bgcolor: '#e0e7ff', color: '#4338ca' }}
                        >
                            <StorefrontOutlinedIcon />
                        </Avatar>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-slate-800">Branch Cover Image</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Upload a crisp storefront photo (optional)
                            </p>
                            <label className="inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors">
                                <CloudUploadOutlinedIcon sx={{ fontSize: 15 }} />
                                {imageFile ? 'Change Image' : 'Upload Photo'}
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleFileChange}
                                />
                            </label>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <TextField
                            fullWidth
                            required
                            size="small"
                            label="Branch Name"
                            placeholder="e.g. Restro Downtown Flagship"
                            value={form.name}
                            error={!!errors.name}
                            helperText={errors.name}
                            onChange={(e) => {
                                setForm((prev) => ({ ...prev, name: e.target.value }));
                                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                            }}
                        />
                        <TextField
                            fullWidth
                            size="small"
                            label="Contact Phone (10 digits)"
                            placeholder="e.g. 9876543210"
                            value={form.phone}
                            error={!!errors.phone}
                            helperText={errors.phone}
                            onChange={(e) => {
                                setForm((prev) => ({ ...prev, phone: e.target.value }));
                                if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                            }}
                        />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs font-semibold text-slate-700">Branch Location</span>
                        <DetectLocationButton
                            disabled={isSubmitting}
                            onDetected={(location: IDetectedLocation) => {
                                setForm((prev) => ({
                                    ...prev,
                                    address: location.address || prev.address,
                                    city: location.city || prev.city,
                                    country: location.country || prev.country,
                                }));
                                setErrors((prev) => ({
                                    ...prev,
                                    address: undefined,
                                    city: undefined,
                                    country: undefined,
                                }));
                            }}
                        />
                    </div>

                    <TextField
                        fullWidth
                        required
                        size="small"
                        label="Street Address"
                        placeholder="e.g. 42 MG Road, Sector 14"
                        value={form.address}
                        error={!!errors.address}
                        helperText={errors.address}
                        onChange={(e) => {
                            setForm((prev) => ({ ...prev, address: e.target.value }));
                            if (errors.address) setErrors((prev) => ({ ...prev, address: undefined }));
                        }}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        <TextField
                            fullWidth
                            required
                            size="small"
                            label="City"
                            value={form.city}
                            error={!!errors.city}
                            helperText={errors.city}
                            onChange={(e) => {
                                setForm((prev) => ({ ...prev, city: e.target.value }));
                                if (errors.city) setErrors((prev) => ({ ...prev, city: undefined }));
                            }}
                        />
                        <TextField
                            fullWidth
                            required
                            size="small"
                            label="Country"
                            value={form.country}
                            error={!!errors.country}
                            helperText={errors.country}
                            onChange={(e) => {
                                setForm((prev) => ({ ...prev, country: e.target.value }));
                                if (errors.country) setErrors((prev) => ({ ...prev, country: undefined }));
                            }}
                        />
                        <TextField
                            fullWidth
                            size="small"
                            type="number"
                            label="Prep / Delivery (mins)"
                            inputProps={{ min: 1, max: 300 }}
                            value={form.deliveryTime}
                            error={!!errors.deliveryTime}
                            helperText={errors.deliveryTime}
                            onChange={(e) => {
                                setForm((prev) => ({ ...prev, deliveryTime: e.target.value }));
                                if (errors.deliveryTime)
                                    setErrors((prev) => ({ ...prev, deliveryTime: undefined }));
                            }}
                        />
                    </div>
                </DialogContent>
                <DialogActions sx={{ px: 3, py: 2 }}>
                    <Button
                        onClick={onClose}
                        disabled={isSubmitting}
                        sx={{ textTransform: 'none', color: '#475569' }}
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
                        {isSubmitting ? 'Saving...' : editingBranch ? 'Save Changes' : 'Create Branch'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

export default BranchFormModal;
