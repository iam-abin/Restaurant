import React, { useEffect, useState } from 'react';
import { Button, TextField } from '@mui/material';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import { createBranchApi, updateBranchApi } from '../../api/apiMethods/restaurant';
import { uploadFileDirectlyToS3 } from '../../api/apiMethods/storage';
import { IBranchListItem } from '../../types';
import { hotToastMessage, IDetectedLocation } from '../../utils';
import { BranchFormSchema, branchFormSchema, validateWithSchema } from '../../schema';
import DetectLocationButton from '../common/DetectLocationButton';
import ImageDropzone from '../common/ImageDropzone';
import AppDialog from '../common/AppDialog';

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
    const [removeExistingImage, setRemoveExistingImage] = useState<boolean>(false);
    const [errors, setErrors] = useState<Partial<Record<keyof BranchFormSchema, string>>>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (!open) return;
        setErrors({});
        setRemoveExistingImage(false);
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

    const handleFileSelect = (file: File): void => {
        setImageFile(file);
        setRemoveExistingImage(false);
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
        setIsSubmitting(true);
        try {
            let uploadedImageUrl = '';
            if (data.image) {
                const s3Result = await uploadFileDirectlyToS3('restaurants', data.image);
                uploadedImageUrl = s3Result.fileUrl;
            }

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
            if (uploadedImageUrl) {
                payload.append('imageUrl', uploadedImageUrl);
            } else if (editingBranch && removeExistingImage) {
                payload.append('clearImage', 'true');
            }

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
        <AppDialog
            open={open}
            onClose={onClose}
            disableClose={isSubmitting}
            maxWidth="sm"
            accent="indigo"
            icon={<StorefrontOutlinedIcon fontSize="small" />}
            title={editingBranch ? 'Edit Branch Details' : 'Create New Branch'}
            subtitle={
                editingBranch
                    ? 'Update storefront cover, location, contact phone, and delivery SLA'
                    : 'Register a new restaurant branch in the platform network'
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
                        {isSubmitting ? 'Saving...' : editingBranch ? 'Save Changes' : 'Create Branch'}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <ImageDropzone
                    label="Branch Cover Image"
                    helperText="Upload a crisp storefront photo (optional)"
                    previewUrl={previewUrl || null}
                    fileName={imageFile?.name || null}
                    error={errors.image}
                    placeholderIcon={<StorefrontOutlinedIcon />}
                    previewAlt={form.name || 'Branch cover preview'}
                    onFileSelect={handleFileSelect}
                    onClear={
                        imageFile || previewUrl
                            ? () => {
                                  if (imageFile) {
                                      setImageFile(null);
                                      setPreviewUrl(removeExistingImage ? '' : editingBranch?.imageUrl || '');
                                  } else {
                                      setPreviewUrl('');
                                      setRemoveExistingImage(true);
                                  }
                              }
                            : undefined
                    }
                />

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
            </div>
        </AppDialog>
    );
};

export default BranchFormModal;
