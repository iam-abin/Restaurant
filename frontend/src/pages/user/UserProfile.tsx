import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { CircularProgress } from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import LocalMallOutlinedIcon from '@mui/icons-material/LocalMallOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';

import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { fetchUserProfile, updateUserProfile } from '../../redux/thunk/profileThunk';
import { uploadFileDirectlyToS3 } from '../../api/apiMethods';
import { IProfile, IUser } from '../../types';
import { useConfirmationContext } from '../../context/confirmationContext';
import { hotToastMessage, IDetectedLocation } from '../../utils';
import { ProfileFormSchema, profileFromSchema, validateWithSchema } from '../../schema';
import DetectLocationButton from '../../components/common/DetectLocationButton';
import ProfileIdentityRail from '../../components/user/ProfileIdentityRail';

const getInitialProfileState = (myProfile: IProfile | null, authData: IUser | null): ProfileFormSchema => {
    const profileUser = typeof myProfile?.userId === 'object' ? myProfile.userId : null;
    const profileAddress = typeof myProfile?.addressId === 'object' ? myProfile.addressId : null;
    return {
        name: profileUser?.name || authData?.name || '',
        phone: profileUser?.phone ? String(profileUser.phone) : authData?.phone ? String(authData.phone) : '',
        address: profileAddress?.address || '',
        city: profileAddress?.city || '',
        country: profileAddress?.country || '',
        image: myProfile?.imageUrl || '',
    };
};

const Profile: React.FC = () => {
    const dispatch = useAppDispatch();
    const { showConfirmation } = useConfirmationContext();
    const { authData } = useAppSelector((state) => state.authReducer);
    const { myProfile, status } = useAppSelector((state) => state.profileReducer);

    const [selectedProfilePicture, setSelectedProfilePicture] = useState<string>('');
    const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
    const [removeExistingImage, setRemoveExistingImage] = useState<boolean>(false);
    const [selectedFileName, setSelectedFileName] = useState<string>('');
    const [errors, setErrors] = useState<Partial<Record<keyof ProfileFormSchema, string>>>({});
    const [profileData, setProfileData] = useState<ProfileFormSchema>(() =>
        getInitialProfileState(myProfile, authData),
    );

    const isLoading = status === 'loading';

    useEffect(() => {
        dispatch(fetchUserProfile());
    }, [dispatch]);

    useEffect(() => {
        if (!myProfile) return;
        const synced = getInitialProfileState(myProfile, authData);
        setProfileData((prev) => ({
            ...synced,
            image: removeExistingImage ? '' : selectedProfilePicture || synced.image || prev.image,
        }));
    }, [myProfile, authData, selectedProfilePicture, removeExistingImage]);

    const baselineData = useMemo(() => getInitialProfileState(myProfile, authData), [myProfile, authData]);

    const hasUnsavedChanges =
        Boolean(selectedImageFile) ||
        removeExistingImage ||
        profileData.name !== baselineData.name ||
        String(profileData.phone) !== String(baselineData.phone) ||
        profileData.address !== baselineData.address ||
        profileData.city !== baselineData.city ||
        profileData.country !== baselineData.country;

    const readinessFields = [
        { label: 'Full Name', done: Boolean(profileData.name.trim()) },
        { label: 'Phone', done: Boolean(String(profileData.phone).trim()) },
        { label: 'Street Address', done: Boolean(profileData.address.trim()) },
        { label: 'City', done: Boolean(profileData.city.trim()) },
        { label: 'Country', done: Boolean(profileData.country.trim()) },
    ];
    const completedCount = readinessFields.filter((f) => f.done).length;
    const isProfileIncomplete = completedCount < readinessFields.length;

    const handleImageSelect = (file: File): void => {
        if (selectedProfilePicture.startsWith('blob:')) {
            URL.revokeObjectURL(selectedProfilePicture);
        }
        const preview = URL.createObjectURL(file);
        setSelectedImageFile(file);
        setRemoveExistingImage(false);
        setSelectedProfilePicture(preview);
        setSelectedFileName(file.name);
        setProfileData((prev) => ({ ...prev, image: preview }));
        setErrors((prev) => ({ ...prev, image: undefined }));
    };

    const handleClearImage = (): void => {
        if (selectedProfilePicture.startsWith('blob:')) {
            URL.revokeObjectURL(selectedProfilePicture);
        }
        if (selectedImageFile) {
            setSelectedImageFile(null);
            setSelectedProfilePicture('');
            setSelectedFileName('');
            setProfileData((prev) => ({
                ...prev,
                image: removeExistingImage ? '' : baselineData.image || '',
            }));
            setErrors((prev) => ({ ...prev, image: undefined }));
            return;
        }
        setSelectedProfilePicture('');
        setSelectedFileName('');
        setRemoveExistingImage(true);
        setProfileData((prev) => ({ ...prev, image: '' }));
        setErrors((prev) => ({ ...prev, image: undefined }));
    };

    const changeHandler = (e: ChangeEvent<HTMLInputElement>): void => {
        const { name, value } = e.target;
        setProfileData((prev) => ({ ...prev, [name]: value }));
        if (errors[name as keyof ProfileFormSchema]) {
            setErrors((prev) => ({ ...prev, [name]: undefined }));
        }
    };

    const handleDiscard = (): void => {
        if (selectedProfilePicture.startsWith('blob:')) {
            URL.revokeObjectURL(selectedProfilePicture);
        }
        setSelectedImageFile(null);
        setRemoveExistingImage(false);
        setSelectedProfilePicture('');
        setSelectedFileName('');
        setProfileData(baselineData);
        setErrors({});
    };

    const handleDetectedLocation = (location: IDetectedLocation): void => {
        setProfileData((prev) => ({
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
    };

    const validateProfileForm = (): boolean => {
        setErrors({});

        const validation = validateWithSchema(profileFromSchema, {
            ...profileData,
            phone: String(profileData.phone).trim(),
            image: profileData.image || undefined,
        });

        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof ProfileFormSchema, string>>);
            return false;
        }

        return true;
    };

    const updateProfileHandler = async (): Promise<void> => {
        if (!validateProfileForm()) return;

        let uploadedImageUrl = '';
        if (selectedImageFile) {
            try {
                const s3Result = await uploadFileDirectlyToS3('profiles', selectedImageFile);
                uploadedImageUrl = s3Result.fileUrl;
            } catch (error: unknown) {
                hotToastMessage((error as Error).message || 'Failed to upload profile image', 'error');
                return;
            }
        }

        const response = await dispatch(
            updateUserProfile({
                name: profileData.name.trim(),
                phone: String(profileData.phone).trim(),
                address: profileData.address.trim(),
                city: profileData.city.trim(),
                country: profileData.country.trim(),
                ...(uploadedImageUrl
                    ? { imageUrl: uploadedImageUrl }
                    : removeExistingImage
                      ? { clearImage: true }
                      : {}),
            }),
        );
        if (response.meta.requestStatus === 'rejected') {
            hotToastMessage(response.payload as string, 'error');
            return;
        }

        if (selectedProfilePicture.startsWith('blob:')) {
            URL.revokeObjectURL(selectedProfilePicture);
        }
        setSelectedImageFile(null);
        setRemoveExistingImage(false);
        setSelectedProfilePicture('');
        setSelectedFileName('');
    };

    const handleUpdateProfileButton = (e: FormEvent<HTMLFormElement>): void => {
        e.preventDefault();
        if (!validateProfileForm()) return;
        showConfirmation({
            title: 'Save profile changes?',
            description: 'Your contact details and address will be updated.',
            onAgree: updateProfileHandler,
            closeText: 'Cancel',
            okayText: 'Save Changes',
        });
    };

    const displayInitial = (profileData.name?.[0] || authData?.name?.[0] || 'U').toUpperCase();
    const locationLine = [profileData.city, profileData.country].filter(Boolean).join(', ');

    return (
        <div className="py-8 lg:py-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-orange-600">
                        Account &amp; Profile
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
                        Your Profile
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Manage your contact details and default address for faster checkout.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <Link
                        to="/orders"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors"
                    >
                        <LocalMallOutlinedIcon sx={{ fontSize: 16 }} />
                        Order History
                    </Link>
                    <Link
                        to="/"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-orange-600 transition-colors"
                    >
                        Order Food
                        <ArrowForwardIcon sx={{ fontSize: 15 }} />
                    </Link>
                </div>
            </div>

            {isProfileIncomplete && (
                <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200/90 text-amber-950">
                    <WarningAmberOutlinedIcon className="text-amber-600 shrink-0 mt-0.5" fontSize="small" />
                    <div className="text-xs sm:text-sm">
                        <p className="font-bold">Complete your profile details</p>
                        <p className="text-amber-800 mt-0.5">
                            Fill in your phone number and address details so branches can coordinate your
                            Take-Home and Dine-In orders smoothly.
                        </p>
                    </div>
                </div>
            )}

            <form
                noValidate
                onSubmit={handleUpdateProfileButton}
                className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start"
            >
                <ProfileIdentityRail
                    profileData={profileData}
                    email={authData?.email}
                    imageError={errors.image}
                    selectedFileName={selectedFileName || undefined}
                    onImageSelect={handleImageSelect}
                    onImageClear={selectedImageFile || profileData.image ? handleClearImage : undefined}
                    readinessFields={readinessFields}
                    completedCount={completedCount}
                    isProfileIncomplete={isProfileIncomplete}
                    displayInitial={displayInitial}
                    locationLine={locationLine}
                />

                <div className="lg:col-span-8 space-y-6">
                    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-5">
                        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                                <PersonOutlineOutlinedIcon fontSize="small" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Personal Details</h3>
                                <p className="text-xs text-slate-500">
                                    Used to identify your Take-Home &amp; Dine-In orders.
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div>
                                <label
                                    htmlFor="profile-name"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Full Name
                                </label>
                                <input
                                    id="profile-name"
                                    type="text"
                                    name="name"
                                    value={profileData.name}
                                    onChange={changeHandler}
                                    placeholder="Enter your full name"
                                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 transition-all"
                                />
                                {errors.name && <p className="text-xs text-rose-600 mt-1.5">{errors.name}</p>}
                            </div>

                            <div>
                                <label
                                    htmlFor="profile-phone"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Phone Number
                                </label>
                                <input
                                    id="profile-phone"
                                    type="tel"
                                    name="phone"
                                    value={profileData.phone}
                                    onChange={changeHandler}
                                    placeholder="10-digit mobile number"
                                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 transition-all"
                                />
                                {errors.phone && (
                                    <p className="text-xs text-rose-600 mt-1.5">{errors.phone}</p>
                                )}
                            </div>

                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Email Address
                                </label>
                                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-500">
                                    <span className="truncate">{authData?.email || '—'}</span>
                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 shrink-0">
                                        <LockOutlinedIcon sx={{ fontSize: 14 }} />
                                        Sign-in Email
                                    </span>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-7 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                            <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                                    <LocalShippingOutlinedIcon fontSize="small" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">Delivery Address</h3>
                                    <p className="text-xs text-slate-500">
                                        Pre-filled automatically when placing orders at any branch.
                                    </p>
                                </div>
                            </div>
                            <DetectLocationButton onDetected={handleDetectedLocation} disabled={isLoading} />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <div className="sm:col-span-2">
                                <label
                                    htmlFor="profile-address"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Street / House Address
                                </label>
                                <input
                                    id="profile-address"
                                    type="text"
                                    name="address"
                                    value={profileData.address}
                                    onChange={changeHandler}
                                    placeholder="Apartment, street name, landmark"
                                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 transition-all"
                                />
                                {errors.address && (
                                    <p className="text-xs text-rose-600 mt-1.5">{errors.address}</p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="profile-city"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    City
                                </label>
                                <input
                                    id="profile-city"
                                    type="text"
                                    name="city"
                                    value={profileData.city}
                                    onChange={changeHandler}
                                    placeholder="e.g. Bengaluru"
                                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 transition-all"
                                />
                                {errors.city && <p className="text-xs text-rose-600 mt-1.5">{errors.city}</p>}
                            </div>

                            <div>
                                <label
                                    htmlFor="profile-country"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Country
                                </label>
                                <input
                                    id="profile-country"
                                    type="text"
                                    name="country"
                                    value={profileData.country}
                                    onChange={changeHandler}
                                    placeholder="e.g. India"
                                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/15 transition-all"
                                />
                                {errors.country && (
                                    <p className="text-xs text-rose-600 mt-1.5">{errors.country}</p>
                                )}
                            </div>
                        </div>

                        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <span className="text-xs text-slate-500">
                                {hasUnsavedChanges
                                    ? 'You have unsaved changes.'
                                    : 'All profile details are up to date.'}
                            </span>

                            <div className="flex items-center gap-3">
                                {hasUnsavedChanges && (
                                    <button
                                        type="button"
                                        onClick={handleDiscard}
                                        disabled={isLoading}
                                        className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition-colors disabled:opacity-50"
                                    >
                                        Discard
                                    </button>
                                )}

                                <button
                                    type="submit"
                                    disabled={isLoading}
                                    className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-orange-600 transition-colors disabled:opacity-60 min-w-[140px]"
                                >
                                    {isLoading ? (
                                        <>
                                            <CircularProgress size={14} color="inherit" />
                                            Saving...
                                        </>
                                    ) : (
                                        'Save Changes'
                                    )}
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            </form>
        </div>
    );
};

export default Profile;
