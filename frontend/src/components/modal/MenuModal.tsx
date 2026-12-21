import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import AsyncCreatableSelect from 'react-select/async-creatable';
import { Button, CircularProgress, FormControlLabel, Switch, TextField, useTheme } from '@mui/material';
import RestaurantMenuOutlinedIcon from '@mui/icons-material/RestaurantMenuOutlined';
import { hotToastMessage } from '../../utils';
import ImageDropzone from '../common/ImageDropzone';
import AppDialog from '../common/AppDialog';
import { MenuFormSchema, menuSchema, validateWithSchema } from '../../schema';
import { IResponse } from '../../types/api';
import { addMenuItemApi } from '../../api/apiMethods/menu';
import { uploadFileDirectlyToS3 } from '../../api/apiMethods/storage';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { searchCuisineApi } from '../../api/apiMethods/cuisine';
import { ICuisineResponse1, IMenu } from '../../types';
import { updateMenu } from '../../redux/thunk/menusThunk';

export interface OptionType {
    value: string;
    label: string;
}

export interface IMenuModalProps {
    isOpen: boolean;
    handleClose: () => void;
    handleMenusDispatch?: (restaurantId: string) => void;
    initialValues?: IMenu;
    isEditMode?: boolean;
}

const MenuModal: React.FC<IMenuModalProps> = ({
    isOpen,
    handleClose,
    handleMenusDispatch,
    initialValues,
    isEditMode,
}) => {
    const theme = useTheme();
    const isDark = theme.palette.mode === 'dark';

    const [isLoading, setIsLoading] = useState(false);
    const [input, setInput] = useState<MenuFormSchema>({
        name: '',
        description: '',
        cuisine: '',
        price: 0,
        salePrice: undefined,
        featured: false,
        image: undefined,
    });

    const [previewImage, setPreviewImage] = useState<string | null>(null);
    const [errors, setErrors] = useState<Partial<Record<keyof MenuFormSchema, string>>>({});
    const [cuisineOptions, setCuisineOptions] = useState<OptionType[]>([]);
    const dispatch = useAppDispatch();
    const restaurantData = useAppSelector((state) => state.restaurantReducer.restaurantData);

    const transformInitialValueCuisine = (values: IMenu) => {
        return { ...values, cuisine: (values.cuisineId as ICuisineResponse1).name };
    };

    useEffect(() => {
        if (isEditMode && initialValues) {
            setInput(transformInitialValueCuisine(initialValues));
            setPreviewImage(initialValues.imageUrl ? initialValues.imageUrl : null);
        } else {
            setInput((prev) => ({ ...prev, featured: false }));
        }
    }, [isEditMode, initialValues]);

    const resetForm = (): void => {
        setInput({
            name: '',
            description: '',
            cuisine: '',
            price: 0,
            salePrice: undefined,
            featured: false,
            image: undefined,
        });
        setPreviewImage(null);
    };

    const handleInputChange = (e: ChangeEvent<HTMLInputElement>): void => {
        const { name, value } = e.target;
        setInput((prev) => ({ ...prev, [name]: value }));
        if (errors[name as keyof MenuFormSchema]) {
            setErrors((prev) => ({ ...prev, [name]: undefined }));
        }
    };

    const handleImageSelect = (file: File): void => {
        setInput((prev) => ({ ...prev, image: file }));
        setErrors((prev) => ({ ...prev, image: undefined }));
        const reader: FileReader = new FileReader();
        reader.onload = () => setPreviewImage(reader.result as string);
        reader.readAsDataURL(file);
    };

    const submitHandler = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
        e.preventDefault();
        setErrors({});

        const validation = validateWithSchema(menuSchema, {
            ...input,
            salePrice:
                input.salePrice === undefined || String(input.salePrice).trim() === ''
                    ? undefined
                    : input.salePrice,
        });
        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof MenuFormSchema, string>>);
            return;
        }

        const validated = validation.data;
        setIsLoading(true);
        try {
            let uploadedImageUrl = '';
            if (validated.image) {
                const s3Result = await uploadFileDirectlyToS3('menus', validated.image);
                uploadedImageUrl = s3Result.fileUrl;
            }

            const formData = new FormData();
            formData.append('name', validated.name);
            if (validated.description) {
                formData.append('description', validated.description);
            }
            formData.append('cuisine', validated.cuisine);
            formData.append('price', validated.price.toString());
            formData.append('salePrice', (validated.salePrice ?? 0).toString());
            formData.append('featured', validated.featured.toString());
            if (uploadedImageUrl) formData.append('imageUrl', uploadedImageUrl);

            const restaurantId = restaurantData?.restaurant._id;
            if (!restaurantId) {
                hotToastMessage('Restaurant ID is missing', 'error');
                setIsLoading(false);
                return;
            }

            if (isEditMode && initialValues) {
                const result = await dispatch(
                    updateMenu({ menuId: initialValues._id, updateData: formData as Partial<IMenu> }),
                );
                if (result.meta.requestStatus === 'rejected') {
                    hotToastMessage(result.payload as string, 'error');
                    return;
                }
            } else {
                const response: IResponse = await addMenuItemApi(formData as unknown as IMenu);
                hotToastMessage(response.message, 'success');
                resetForm();
            }

            if (handleMenusDispatch) {
                handleMenusDispatch(restaurantId);
            }

            setPreviewImage(null);
            handleClose();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message, 'error');
        } finally {
            setIsLoading(false);
        }
    };

    const fetchCuisineSearchResult = async (searchtext?: string): Promise<void> => {
        const result: IResponse = await searchCuisineApi(searchtext);
        const mappedCuisineOptions: OptionType[] = (result.data as ICuisineResponse1[]).map((cuisine) => ({
            value: cuisine.name,
            label: cuisine.name,
        }));
        setCuisineOptions(mappedCuisineOptions);
    };

    useEffect(() => {
        if (!isOpen) return;
        void fetchCuisineSearchResult();
    }, [isOpen]);

    const handleSelectInputChange = (newValue: OptionType | null): void => {
        setInput((prev) => ({ ...prev, cuisine: newValue ? newValue.value : '' }));
        if (errors.cuisine) {
            setErrors((prev) => ({ ...prev, cuisine: undefined }));
        }
    };

    const promiseOptions = (inputValue: string): Promise<OptionType[]> =>
        new Promise<OptionType[]>((resolve) => {
            void fetchCuisineSearchResult(inputValue).then(() => resolve(cuisineOptions));
        });

    return (
        <AppDialog
            open={isOpen}
            onClose={handleClose}
            disableClose={isLoading}
            maxWidth="sm"
            accent="emerald"
            icon={<RestaurantMenuOutlinedIcon fontSize="small" />}
            title={isEditMode ? 'Edit Menu Item' : 'Add New Menu Item'}
            subtitle={
                isEditMode
                    ? 'Update dish description, pricing, cuisine tag, or photo'
                    : 'Publish a new dish directly to your branch menu'
            }
            onSubmit={submitHandler}
            actions={
                <>
                    <Button
                        onClick={handleClose}
                        disabled={isLoading}
                        sx={{ textTransform: 'none', color: 'text.secondary', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="contained"
                        disabled={isLoading}
                        startIcon={isLoading ? <CircularProgress size={14} color="inherit" /> : undefined}
                        sx={{
                            backgroundColor: '#059669',
                            '&:hover': { backgroundColor: '#047857' },
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: '10px',
                            px: 2.5,
                        }}
                    >
                        {isLoading ? 'Saving...' : isEditMode ? 'Save Changes' : 'Add Dish'}
                    </Button>
                </>
            }
        >
            <div className="space-y-4">
                <ImageDropzone
                    label="Dish Image"
                    required={!isEditMode}
                    helperText="Appears on the branch menu card for customers"
                    previewUrl={previewImage}
                    fileName={input.image instanceof File ? input.image.name : null}
                    error={errors.image}
                    previewShape="banner"
                    previewAlt={input.name || 'Menu dish preview'}
                    onFileSelect={handleImageSelect}
                    onClear={
                        input.image instanceof File
                            ? () => {
                                  setInput((prev) => ({ ...prev, image: undefined }));
                                  setPreviewImage(
                                      isEditMode && initialValues?.imageUrl ? initialValues.imageUrl : null,
                                  );
                              }
                            : undefined
                    }
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <TextField
                        fullWidth
                        required
                        size="small"
                        label="Dish Name"
                        name="name"
                        value={input.name ?? ''}
                        onChange={handleInputChange}
                        error={!!errors.name}
                        helperText={errors.name}
                        className="sm:col-span-2"
                    />

                    <TextField
                        fullWidth
                        size="small"
                        label="Description"
                        name="description"
                        value={input.description ?? ''}
                        onChange={handleInputChange}
                        error={!!errors.description}
                        helperText={errors.description}
                        multiline
                        minRows={2}
                        className="sm:col-span-2"
                    />

                    <TextField
                        fullWidth
                        required
                        size="small"
                        label="Price (₹)"
                        name="price"
                        value={input.price ?? 0}
                        onChange={handleInputChange}
                        error={!!errors.price}
                        helperText={errors.price}
                        type="number"
                    />

                    <TextField
                        fullWidth
                        size="small"
                        label="Sale Price (₹)"
                        name="salePrice"
                        value={input.salePrice ?? ''}
                        onChange={handleInputChange}
                        error={!!errors.salePrice}
                        helperText={errors.salePrice || 'Optional discounted price'}
                        type="number"
                    />
                </div>

                <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-slate-800">
                        Cuisine Tag <span className="text-rose-500">*</span>
                    </p>
                    <AsyncCreatableSelect
                        cacheOptions
                        placeholder="Select or type a cuisine..."
                        options={cuisineOptions}
                        defaultOptions={cuisineOptions}
                        loadOptions={promiseOptions}
                        onChange={handleSelectInputChange}
                        defaultValue={input?.cuisine ? { value: input.cuisine, label: input.cuisine } : null}
                        styles={{
                            control: (base) => ({
                                ...base,
                                borderRadius: '10px',
                                minHeight: '40px',
                                backgroundColor: isDark ? '#0f172a' : '#ffffff',
                                borderColor: errors.cuisine
                                    ? '#f43f5e'
                                    : isDark
                                      ? 'rgba(148, 163, 184, 0.25)'
                                      : '#cbd5e1',
                                boxShadow: 'none',
                                fontSize: '0.875rem',
                            }),
                            menu: (base) => ({
                                ...base,
                                backgroundColor: isDark ? '#0f172a' : '#ffffff',
                                border: isDark ? '1px solid rgba(148, 163, 184, 0.25)' : '1px solid #e2e8f0',
                                borderRadius: '10px',
                                zIndex: 50,
                            }),
                            option: (base, state) => ({
                                ...base,
                                backgroundColor: state.isFocused
                                    ? isDark
                                        ? 'rgba(16, 185, 129, 0.2)'
                                        : '#ecfdf5'
                                    : 'transparent',
                                color: isDark ? '#f1f5f9' : '#0f172a',
                                fontSize: '0.875rem',
                            }),
                            singleValue: (base) => ({
                                ...base,
                                color: isDark ? '#f1f5f9' : '#0f172a',
                            }),
                            input: (base) => ({
                                ...base,
                                color: isDark ? '#f1f5f9' : '#0f172a',
                            }),
                        }}
                    />
                    {errors.cuisine && <p className="text-xs font-medium text-rose-600">{errors.cuisine}</p>}
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold text-slate-800">Featured Dish</p>
                        <p className="text-[11px] text-slate-500">
                            Highlight as Chef&apos;s recommendation on storefront menus
                        </p>
                    </div>
                    <FormControlLabel
                        label=""
                        sx={{ m: 0 }}
                        control={
                            <Switch
                                checked={!!input.featured}
                                onChange={(e) =>
                                    setInput((prev) => ({ ...prev, featured: e.target.checked }))
                                }
                                color="success"
                            />
                        }
                    />
                </div>
            </div>
        </AppDialog>
    );
};

export default MenuModal;
