import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CircularProgress } from '@mui/material';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';

import { hotToastMessage, IDetectedLocation } from '../../utils';
import { RestaurantFormSchema, restaurantFromSchema, validateWithSchema } from '../../schema';
import { updateRestaurantApi, uploadFileDirectlyToS3 } from '../../api/apiMethods';
import { IResponse, ICuisineResponse, IRestaurant, IUser } from '../../types';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { fetchMyRestaurant } from '../../redux/thunk/restaurantThunk';
import { useConfirmationContext } from '../../context/confirmationContext';
import DetectLocationButton from '../../components/common/DetectLocationButton';
import ApiErrorState from '../../components/common/ApiErrorState';
import { BranchSettingsSkeleton } from '../../components/shimmer';
import BranchIdentityRail from '../../components/restaurant/BranchIdentityRail';
import BranchTimingHolidayPanel from '../../components/common/BranchTimingHolidayPanel';
import BranchFeatureSettingsCard from '../../components/common/BranchFeatureSettingsCard';
import SettingsSubTabs, { ISettingsSubTabItem } from '../../components/settings/SettingsSubTabs';
import AppearanceSettingsPanel from '../../components/settings/AppearanceSettingsPanel';

type BranchSettingsTab = 'general' | 'appearance' | 'hours' | 'features';

const resolveTabFromParam = (tabParam: string | null): BranchSettingsTab => {
    if (tabParam === 'appearance') return 'appearance';
    if (tabParam === 'hours') return 'hours';
    if (tabParam === 'features') return 'features';
    return 'general';
};

const getInitialBranchForm = (restaurant: IRestaurant | null): RestaurantFormSchema => ({
    name: restaurant?.name || restaurant?.ownerId?.name || '',
    city: restaurant?.addressId?.city || '',
    country: restaurant?.addressId?.country || '',
    deliveryTime: restaurant?.deliveryTime ?? 0,
    phone: restaurant?.phone
        ? String(restaurant.phone)
        : (restaurant?.ownerId as IUser)?.phone
          ? String((restaurant?.ownerId as IUser)?.phone)
          : '',
    image: undefined,
});

const inputFieldClass =
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 transition-all';

const RestaurantProfile: React.FC = () => {
    const dispatch = useAppDispatch();
    const { showConfirmation } = useConfirmationContext();
    const [searchParams, setSearchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState<BranchSettingsTab>(() =>
        resolveTabFromParam(searchParams.get('tab')),
    );

    const handleTabChange = (nextTab: BranchSettingsTab): void => {
        setActiveTab(nextTab);
        setSearchParams(nextTab === 'general' ? {} : { tab: nextTab }, { replace: true });
    };

    const {
        restaurantData,
        status: restaurantStatus,
        error: restaurantError,
    } = useAppSelector((state) => state.restaurantReducer);

    const restaurant: IRestaurant | null = restaurantData?.restaurant ?? null;
    const cuisines: ICuisineResponse[] = restaurantData?.cuisines ?? [];

    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [removeExistingImage, setRemoveExistingImage] = useState<boolean>(false);
    const [previewUrl, setPreviewUrl] = useState<string | undefined>(undefined);
    const [input, setInput] = useState<RestaurantFormSchema>(() => getInitialBranchForm(restaurant));
    const [errors, setErrors] = useState<Partial<Record<keyof RestaurantFormSchema, string>>>({});

    useEffect(() => {
        void dispatch(fetchMyRestaurant());
    }, [dispatch]);

    useEffect(() => {
        if (!restaurant) return;
        setInput(getInitialBranchForm(restaurant));
        setSelectedFile(null);
        setRemoveExistingImage(false);
    }, [restaurant]);

    useEffect(() => {
        if (!selectedFile) {
            setPreviewUrl(removeExistingImage ? undefined : restaurant?.imageUrl || undefined);
            return;
        }
        const objectUrl = URL.createObjectURL(selectedFile);
        setPreviewUrl(objectUrl);
        return () => URL.revokeObjectURL(objectUrl);
    }, [selectedFile, restaurant?.imageUrl, removeExistingImage]);

    const baseline = useMemo(() => getInitialBranchForm(restaurant), [restaurant]);

    const hasUnsavedChanges =
        Boolean(selectedFile) ||
        removeExistingImage ||
        input.name !== baseline.name ||
        input.city !== baseline.city ||
        input.country !== baseline.country ||
        Number(input.deliveryTime) !== Number(baseline.deliveryTime) ||
        String(input.phone) !== String(baseline.phone);

    const readinessFields = [
        { label: 'Branch Name', done: Boolean(input.name.trim()) },
        { label: 'Contact Phone', done: Boolean(String(input.phone ?? '').trim()) },
        { label: 'City', done: Boolean(input.city.trim()) },
        { label: 'Country', done: Boolean(input.country.trim()) },
        { label: 'Delivery Time SLA', done: Number(input.deliveryTime) > 0 },
    ];
    const completedCount = readinessFields.filter((f) => f.done).length;
    const isProfileIncomplete = completedCount < readinessFields.length;

    const handleFieldChange = (e: ChangeEvent<HTMLInputElement>): void => {
        const { name, value, type } = e.target;
        setInput((prev) => ({
            ...prev,
            [name]: type === 'number' ? (value === '' ? 0 : Number(value)) : value,
        }));
        if (errors[name as keyof RestaurantFormSchema]) {
            setErrors((prev) => ({ ...prev, [name]: undefined }));
        }
    };

    const handleImageSelect = (file: File): void => {
        setSelectedFile(file);
        setRemoveExistingImage(false);
        setInput((prev) => ({ ...prev, image: file }));
        setErrors((prev) => ({ ...prev, image: undefined }));
    };

    const handleClearImage = (): void => {
        setSelectedFile(null);
        if (!selectedFile) setRemoveExistingImage(true);
        setInput((prev) => ({ ...prev, image: undefined }));
        setErrors((prev) => ({ ...prev, image: undefined }));
    };

    const handleDetectedLocation = (location: IDetectedLocation): void => {
        setInput((prev) => ({
            ...prev,
            city: location.city || prev.city,
            country: location.country || prev.country,
        }));
        setErrors((prev) => ({ ...prev, city: undefined, country: undefined }));
    };

    const handleResetChanges = (): void => {
        setInput(baseline);
        setSelectedFile(null);
        setRemoveExistingImage(false);
        setErrors({});
    };

    const validateForm = () => {
        setErrors({});
        const validation = validateWithSchema(restaurantFromSchema, {
            ...input,
            phone: String(input.phone ?? '').trim(),
        });
        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof RestaurantFormSchema, string>>);
            return null;
        }
        return validation.data;
    };

    const submitBranchUpdate = async (): Promise<void> => {
        const validated = validateForm();
        if (!validated || !restaurant) return;

        setIsSaving(true);
        try {
            let uploadedImageUrl = '';
            if (validated.image) {
                const s3Result = await uploadFileDirectlyToS3('restaurants', validated.image);
                uploadedImageUrl = s3Result.fileUrl;
            }

            const formData = new FormData();
            formData.append('name', validated.name);
            formData.append('city', validated.city);
            formData.append('country', validated.country);
            formData.append('deliveryTime', validated.deliveryTime.toString());
            formData.append('phone', validated.phone);
            if (uploadedImageUrl) {
                formData.append('imageUrl', uploadedImageUrl);
            } else if (removeExistingImage) {
                formData.append('clearImage', 'true');
            }

            const response: IResponse = await updateRestaurantApi(formData);
            hotToastMessage(response.message, 'success');
            setSelectedFile(null);
            setRemoveExistingImage(false);
            await dispatch(fetchMyRestaurant());
        } catch (error: unknown) {
            hotToastMessage((error as Error).message, 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleSubmitForm = (e: FormEvent<HTMLFormElement>): void => {
        e.preventDefault();
        if (!validateForm()) return;
        showConfirmation({
            title: 'Save branch settings?',
            description: 'Your branch name, contact details, delivery SLA, and banner photo will be updated.',
            onAgree: submitBranchUpdate,
            closeText: 'Cancel',
            okayText: 'Save Settings',
        });
    };

    const branchTabs: ISettingsSubTabItem<BranchSettingsTab>[] = [
        {
            id: 'general',
            label: 'Branch Profile',
            icon: <StorefrontOutlinedIcon sx={{ fontSize: 17 }} />,
            ...(hasUnsavedChanges ? { badge: 'Unsaved' } : {}),
        },
        {
            id: 'appearance',
            label: 'Appearance & Themes',
            icon: <PaletteOutlinedIcon sx={{ fontSize: 17 }} />,
        },
        {
            id: 'hours',
            label: 'Hours & Holidays',
            icon: <ScheduleOutlinedIcon sx={{ fontSize: 17 }} />,
        },
        {
            id: 'features',
            label: 'Features & Payments',
            icon: <TuneOutlinedIcon sx={{ fontSize: 17 }} />,
        },
    ];

    const renderGeneralTab = () => {
        const fallback = renderBranchStatusFallback();
        if (fallback) return fallback;

        const locationLine = [input.city, input.country].filter(Boolean).join(', ');

        return (
            <div className="space-y-5">
                {isProfileIncomplete && (
                    <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200/90 text-amber-950">
                        <WarningAmberOutlinedIcon
                            className="text-amber-600 shrink-0 mt-0.5"
                            fontSize="small"
                        />
                        <div className="text-xs sm:text-sm">
                            <p className="font-bold">Complete your branch profile to appear in search</p>
                            <p className="text-amber-800 mt-0.5">
                                Fill in branch name, phone, city, country, and estimated delivery time so
                                customers can browse and place orders.
                            </p>
                        </div>
                    </div>
                )}

                <form
                    noValidate
                    onSubmit={handleSubmitForm}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start"
                >
                    {/* Left Column: Branch Cover Preview & Listing Readiness */}
                    <BranchIdentityRail
                        name={input.name}
                        locationLine={locationLine}
                        deliveryTime={Number(input.deliveryTime)}
                        previewUrl={previewUrl}
                        selectedFileName={selectedFile?.name}
                        imageError={errors.image}
                        onImageSelect={handleImageSelect}
                        onImageClear={selectedFile || previewUrl ? handleClearImage : undefined}
                        readinessFields={readinessFields}
                        completedCount={completedCount}
                        isProfileIncomplete={isProfileIncomplete}
                        cuisines={cuisines}
                    />

                    {/* Right Column: Editable Branch Configuration Cards */}
                    <div className="lg:col-span-8 space-y-6">
                        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-5">
                            <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                                    <StorefrontOutlinedIcon fontSize="small" />
                                </div>
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">
                                        Branch Identity &amp; Operations
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Displayed to customers on branch pages and order confirmations.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div className="sm:col-span-2">
                                    <label
                                        htmlFor="branch-name"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Branch Name
                                    </label>
                                    <input
                                        id="branch-name"
                                        type="text"
                                        name="name"
                                        value={input.name}
                                        onChange={handleFieldChange}
                                        placeholder="e.g. Restro Indiranagar"
                                        className={inputFieldClass}
                                    />
                                    {errors.name && (
                                        <p className="mt-1 text-xs text-rose-600">{errors.name}</p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="branch-phone"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Contact Phone
                                    </label>
                                    <input
                                        id="branch-phone"
                                        type="tel"
                                        inputMode="numeric"
                                        maxLength={10}
                                        name="phone"
                                        value={input.phone}
                                        onChange={handleFieldChange}
                                        placeholder="10-digit mobile number"
                                        className={inputFieldClass}
                                    />
                                    {errors.phone && (
                                        <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="branch-delivery-time"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Estimated Delivery Time (minutes)
                                    </label>
                                    <input
                                        id="branch-delivery-time"
                                        type="number"
                                        min={1}
                                        max={300}
                                        name="deliveryTime"
                                        value={input.deliveryTime}
                                        onChange={handleFieldChange}
                                        placeholder="e.g. 25"
                                        className={inputFieldClass}
                                    />
                                    {errors.deliveryTime && (
                                        <p className="mt-1 text-xs text-rose-600">{errors.deliveryTime}</p>
                                    )}
                                </div>
                            </div>
                        </section>

                        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center">
                                        <LocationOnOutlinedIcon fontSize="small" />
                                    </div>
                                    <div>
                                        <h2 className="text-base font-bold text-slate-900">
                                            Branch Location
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            Used by customers to find nearby pickup &amp; delivery branches.
                                        </p>
                                    </div>
                                </div>

                                <DetectLocationButton
                                    onDetected={handleDetectedLocation}
                                    disabled={isSaving}
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                                <div>
                                    <label
                                        htmlFor="branch-city"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        City
                                    </label>
                                    <input
                                        id="branch-city"
                                        type="text"
                                        name="city"
                                        value={input.city}
                                        onChange={handleFieldChange}
                                        placeholder="e.g. Bengaluru"
                                        className={inputFieldClass}
                                    />
                                    {errors.city && (
                                        <p className="mt-1 text-xs text-rose-600">{errors.city}</p>
                                    )}
                                </div>

                                <div>
                                    <label
                                        htmlFor="branch-country"
                                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                                    >
                                        Country
                                    </label>
                                    <input
                                        id="branch-country"
                                        type="text"
                                        name="country"
                                        value={input.country}
                                        onChange={handleFieldChange}
                                        placeholder="e.g. India"
                                        className={inputFieldClass}
                                    />
                                    {errors.country && (
                                        <p className="mt-1 text-xs text-rose-600">{errors.country}</p>
                                    )}
                                </div>
                            </div>
                        </section>

                        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-xs text-slate-500">
                                {hasUnsavedChanges
                                    ? 'You have unsaved changes.'
                                    : 'All branch settings are up to date.'}
                            </p>

                            <div className="flex items-center gap-3">
                                {hasUnsavedChanges && (
                                    <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={handleResetChanges}
                                        className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 border border-slate-200 disabled:opacity-50 transition-colors"
                                    >
                                        Discard
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    disabled={isSaving}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-60 transition-colors"
                                >
                                    {isSaving && <CircularProgress size={14} color="inherit" />}
                                    <span>{isSaving ? 'Saving Settings...' : 'Save Branch Settings'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </form>
            </div>
        );
    };

    const renderBranchStatusFallback = () => {
        if (!restaurantData && restaurantStatus === 'loading') {
            return <BranchSettingsSkeleton />;
        }
        if (!restaurantData && restaurantStatus === 'failed') {
            return (
                <div className="bg-white rounded-2xl border border-rose-200/90 shadow-sm my-4">
                    <ApiErrorState
                        message={restaurantError || 'Unable to load branch settings.'}
                        onRetry={() => dispatch(fetchMyRestaurant())}
                    />
                </div>
            );
        }
        return null;
    };

    const renderActiveTab = () => {
        if (activeTab === 'appearance') {
            return <AppearanceSettingsPanel accentColor="emerald" />;
        }
        if (activeTab === 'hours') {
            const fallback = renderBranchStatusFallback();
            if (fallback || !restaurant?._id) return fallback;
            return (
                <BranchTimingHolidayPanel
                    restaurantId={restaurant._id}
                    branchName={restaurant.name}
                    accentColor="emerald"
                    onUpdated={() => {
                        void dispatch(fetchMyRestaurant());
                    }}
                />
            );
        }
        if (activeTab === 'features') {
            const fallback = renderBranchStatusFallback();
            if (fallback || !restaurant?._id) return fallback;
            return (
                <BranchFeatureSettingsCard
                    restaurantId={restaurant._id}
                    branchName={restaurant.name}
                    accentColor="emerald"
                />
            );
        }
        return renderGeneralTab();
    };

    return (
        <div className="py-2 space-y-5">
            <SettingsSubTabs
                tabs={branchTabs}
                activeTab={activeTab}
                onChange={handleTabChange}
                accentColor="emerald"
            />

            {renderActiveTab()}
        </div>
    );
};

export default RestaurantProfile;
