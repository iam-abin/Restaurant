import React, { useEffect, useMemo, useState } from 'react';
import {
    Button,
    FormControl,
    FormControlLabel,
    InputLabel,
    MenuItem,
    Select,
    Switch,
    TextField,
} from '@mui/material';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';
import { createAdminProductApi, updateAdminProductApi } from '../../api/apiMethods/menu';
import { uploadFileDirectlyToS3 } from '../../api/apiMethods/storage';
import { IAdminProductItem, ICategoryTreeItem } from '../../types';
import { hotToastMessage } from '../../utils';
import { getGlobalProductSchema, validateWithSchema } from '../../schema';
import ImageDropzone from '../common/ImageDropzone';
import AppDialog from '../common/AppDialog';

interface IProductFormModalProps {
    open: boolean;
    editingProduct: IAdminProductItem | null;
    categoryTree: ICategoryTreeItem[];
    onClose: () => void;
    onSuccess: () => void;
}

interface IProductFormState {
    name: string;
    description: string;
    cuisine: string;
    categoryId: string;
    subCategoryId: string;
    price: string;
    salePrice: string;
    featured: boolean;
}

const INITIAL_STATE: IProductFormState = {
    name: '',
    description: '',
    cuisine: '',
    categoryId: '',
    subCategoryId: '',
    price: '',
    salePrice: '',
    featured: false,
};

const ProductFormModal: React.FC<IProductFormModalProps> = ({
    open,
    editingProduct,
    categoryTree,
    onClose,
    onSuccess,
}) => {
    const [form, setForm] = useState<IProductFormState>(INITIAL_STATE);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string>('');
    const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    useEffect(() => {
        if (!open) return;
        setErrors({});
        if (editingProduct) {
            setForm({
                name: editingProduct.name || '',
                description: editingProduct.description || '',
                cuisine: editingProduct.cuisine || '',
                categoryId: editingProduct.categoryId || '',
                subCategoryId: editingProduct.subCategoryId || '',
                price: String(editingProduct.price ?? ''),
                salePrice: String(editingProduct.salePrice ?? ''),
                featured: Boolean(editingProduct.featured),
            });
            setPreviewUrl(editingProduct.imageUrl || '');
        } else {
            setForm(INITIAL_STATE);
            setPreviewUrl('');
        }
        setImageFile(null);
    }, [open, editingProduct]);

    const availableSubCategories = useMemo(() => {
        if (!form.categoryId) return [];
        return categoryTree.find((c) => c._id === form.categoryId)?.subCategories ?? [];
    }, [categoryTree, form.categoryId]);

    const handleFileSelect = (file: File): void => {
        setImageFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        if (errors.image) setErrors((prev) => ({ ...prev, image: undefined }));
    };

    const handleSubmit = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        setErrors({});

        const schema = getGlobalProductSchema(Boolean(editingProduct));
        const validation = validateWithSchema(schema, {
            ...form,
            image: imageFile ?? undefined,
        });
        if (!validation.success) {
            setErrors(validation.errors);
            return;
        }

        const data = validation.data;
        setIsSubmitting(true);
        try {
            let uploadedImageUrl = '';
            if (data.image) {
                const s3Result = await uploadFileDirectlyToS3('menus', data.image);
                uploadedImageUrl = s3Result.fileUrl;
            }

            const payload = new FormData();
            payload.append('name', data.name);
            payload.append('description', data.description);
            if (data.cuisine) {
                payload.append('cuisine', data.cuisine);
            }
            payload.append('categoryId', data.categoryId ?? '');
            payload.append('subCategoryId', data.subCategoryId ?? '');
            payload.append('price', String(data.price));
            payload.append('salePrice', String(data.salePrice));
            payload.append('featured', String(data.featured));
            if (uploadedImageUrl) {
                payload.append('imageUrl', uploadedImageUrl);
            }

            const res = editingProduct
                ? await updateAdminProductApi(editingProduct._id, payload)
                : await createAdminProductApi(payload);
            hotToastMessage(
                res.message || `Product ${editingProduct ? 'updated' : 'created'} successfully`,
                'success',
            );
            onSuccess();
            onClose();
        } catch (error: unknown) {
            hotToastMessage(
                (error as Error).message || `Failed to ${editingProduct ? 'update' : 'create'} product`,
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
            icon={<FastfoodOutlinedIcon fontSize="small" />}
            title={editingProduct ? 'Edit Global Product' : 'Add Global Catalog Product'}
            subtitle={
                editingProduct
                    ? 'Changes apply across the central catalog for all restaurant branches'
                    : 'Publish a global menu item synced across all participating branches'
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
                        {isSubmitting
                            ? 'Saving...'
                            : editingProduct
                              ? 'Save Changes'
                              : 'Publish to All Branches'}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <ImageDropzone
                    label="Product Image"
                    required={!editingProduct}
                    helperText="Shown across all restaurant branches and customer menus"
                    previewUrl={previewUrl || null}
                    fileName={imageFile?.name || null}
                    error={errors.image}
                    placeholderIcon={<FastfoodOutlinedIcon />}
                    previewAlt={form.name || 'Product image preview'}
                    onFileSelect={handleFileSelect}
                    onClear={
                        imageFile
                            ? () => {
                                  setImageFile(null);
                                  setPreviewUrl(editingProduct?.imageUrl || '');
                              }
                            : undefined
                    }
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <TextField
                        fullWidth
                        required
                        size="small"
                        label="Product Name"
                        placeholder="e.g. McSpicy Paneer Burger"
                        value={form.name}
                        error={!!errors.name}
                        helperText={errors.name}
                        onChange={(e) => {
                            setForm((p) => ({ ...p, name: e.target.value }));
                            if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                        }}
                    />
                    <TextField
                        fullWidth
                        size="small"
                        label="Cuisine / Tag (optional)"
                        placeholder="e.g. burgers, beverages"
                        value={form.cuisine}
                        error={!!errors.cuisine}
                        helperText={errors.cuisine}
                        onChange={(e) => {
                            setForm((p) => ({ ...p, cuisine: e.target.value }));
                            if (errors.cuisine) setErrors((prev) => ({ ...prev, cuisine: undefined }));
                        }}
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <FormControl fullWidth size="small">
                        <InputLabel id="product-category-select-label">Category</InputLabel>
                        <Select
                            labelId="product-category-select-label"
                            value={form.categoryId}
                            label="Category"
                            onChange={(e) =>
                                setForm((p) => ({
                                    ...p,
                                    categoryId: e.target.value,
                                    subCategoryId: '',
                                }))
                            }
                        >
                            <MenuItem value="">None</MenuItem>
                            {categoryTree.map((cat) => (
                                <MenuItem key={cat._id} value={cat._id}>
                                    {cat.name}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    <FormControl fullWidth size="small" disabled={!form.categoryId}>
                        <InputLabel id="product-subcategory-select-label">Subcategory</InputLabel>
                        <Select
                            labelId="product-subcategory-select-label"
                            value={form.subCategoryId}
                            label="Subcategory"
                            onChange={(e) => setForm((p) => ({ ...p, subCategoryId: e.target.value }))}
                        >
                            <MenuItem value="">None</MenuItem>
                            {availableSubCategories.map((sub) => (
                                <MenuItem key={sub._id} value={sub._id}>
                                    {sub.name}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </div>

                <TextField
                    fullWidth
                    required
                    multiline
                    minRows={2}
                    size="small"
                    label="Description"
                    placeholder="Describe ingredients, portion size, or highlights (10-200 chars)"
                    value={form.description}
                    error={!!errors.description}
                    helperText={errors.description}
                    onChange={(e) => {
                        setForm((p) => ({ ...p, description: e.target.value }));
                        if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
                    }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <TextField
                        fullWidth
                        required
                        size="small"
                        type="number"
                        label="Original Price (₹)"
                        inputProps={{ min: 0, max: 100000, step: 'any' }}
                        value={form.price}
                        error={!!errors.price}
                        helperText={errors.price}
                        onChange={(e) => {
                            setForm((p) => ({ ...p, price: e.target.value }));
                            if (errors.price) setErrors((prev) => ({ ...prev, price: undefined }));
                        }}
                    />
                    <TextField
                        fullWidth
                        required
                        size="small"
                        type="number"
                        label="Sale Price (₹)"
                        inputProps={{ min: 0, max: 100000, step: 'any' }}
                        value={form.salePrice}
                        error={!!errors.salePrice}
                        helperText={errors.salePrice}
                        onChange={(e) => {
                            setForm((p) => ({ ...p, salePrice: e.target.value }));
                            if (errors.salePrice) setErrors((prev) => ({ ...prev, salePrice: undefined }));
                        }}
                    />
                </div>

                <FormControlLabel
                    control={
                        <Switch
                            checked={form.featured}
                            onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                        />
                    }
                    label={
                        <span className="text-xs font-semibold text-slate-700">Mark as Featured Product</span>
                    }
                />
            </div>
        </AppDialog>
    );
};

export default ProductFormModal;
