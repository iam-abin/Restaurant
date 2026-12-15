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
import { createAdminCategoryApi, updateAdminCategoryApi } from '../../api/apiMethods/menu';
import { ICategorySummaryItem, ICategoryTreeItem } from '../../types';
import { hotToastMessage } from '../../utils';
import { CategoryFormSchema, categoryFormSchema, validateWithSchema } from '../../schema';

interface ICategoryFormModalProps {
    open: boolean;
    editingCategory: ICategorySummaryItem | null;
    defaultParentId: string;
    categoryTree: ICategoryTreeItem[];
    onClose: () => void;
    onSuccess: () => Promise<void> | void;
}

const CategoryFormModal: React.FC<ICategoryFormModalProps> = ({
    open,
    editingCategory,
    defaultParentId,
    categoryTree,
    onClose,
    onSuccess,
}) => {
    const [name, setName] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [parentId, setParentId] = useState<string>('');
    const [errors, setErrors] = useState<Partial<Record<keyof CategoryFormSchema, string>>>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (!open) return;
        setErrors({});
        if (editingCategory) {
            setName(editingCategory.name);
            setDescription(editingCategory.description || '');
            setParentId(editingCategory.parentId?._id || '');
        } else {
            setName('');
            setDescription('');
            setParentId(defaultParentId);
        }
    }, [open, editingCategory, defaultParentId]);

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        setErrors({});

        const validation = validateWithSchema(categoryFormSchema, {
            name,
            description,
            parentId,
        });
        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof CategoryFormSchema, string>>);
            return;
        }

        const data = validation.data;
        setIsSubmitting(true);
        try {
            if (editingCategory) {
                const res = await updateAdminCategoryApi(editingCategory._id, {
                    name: data.name,
                    description: data.description ?? '',
                    parentId: data.parentId || null,
                });
                hotToastMessage(res.message || 'Category updated successfully', 'success');
            } else {
                const res = await createAdminCategoryApi({
                    name: data.name,
                    ...(data.description ? { description: data.description } : {}),
                    ...(data.parentId ? { parentId: data.parentId } : {}),
                });
                hotToastMessage(res.message || 'Category created successfully', 'success');
            }
            onClose();
            await onSuccess();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to save category', 'error');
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
                    {editingCategory ? 'Edit Category' : parentId ? 'Add Subcategory' : 'Add Category'}
                </DialogTitle>
                <DialogContent className="space-y-3 pt-2">
                    <FormControl fullWidth size="small" margin="dense">
                        <InputLabel id="cat-parent-select-label">Parent Category</InputLabel>
                        <Select
                            labelId="cat-parent-select-label"
                            value={parentId}
                            label="Parent Category"
                            onChange={(e) => setParentId(e.target.value)}
                        >
                            <MenuItem value="">None (Top-Level Category)</MenuItem>
                            {categoryTree
                                .filter((c) => c._id !== editingCategory?._id)
                                .map((cat) => (
                                    <MenuItem key={cat._id} value={cat._id}>
                                        {cat.name}
                                    </MenuItem>
                                ))}
                        </Select>
                    </FormControl>

                    <TextField
                        fullWidth
                        required
                        margin="dense"
                        size="small"
                        label={parentId ? 'Subcategory Name' : 'Category Name'}
                        placeholder={parentId ? 'e.g. Veg Burgers' : 'e.g. Burgers & Wraps'}
                        value={name}
                        error={!!errors.name}
                        helperText={errors.name}
                        onChange={(e) => {
                            setName(e.target.value);
                            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                        }}
                    />

                    <TextField
                        fullWidth
                        multiline
                        minRows={2}
                        margin="dense"
                        size="small"
                        label="Description (optional)"
                        value={description}
                        error={!!errors.description}
                        helperText={errors.description}
                        onChange={(e) => {
                            setDescription(e.target.value);
                            if (errors.description)
                                setErrors((prev) => ({ ...prev, description: undefined }));
                        }}
                    />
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
                        {isSubmitting ? 'Saving...' : editingCategory ? 'Save Changes' : 'Create'}
                    </Button>
                </DialogActions>
            </form>
        </Dialog>
    );
};

export default CategoryFormModal;
