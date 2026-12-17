import { useState } from 'react';
import { Link } from 'react-router';
import { Avatar } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import RestaurantMenuOutlinedIcon from '@mui/icons-material/RestaurantMenuOutlined';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import { ProfileFormSchema } from '../../schema';
import ActiveSessionsModal from '../modal/ActiveSessionsModal';
import ImageDropzone from '../common/ImageDropzone';

export interface ReadinessFieldItem {
    label: string;
    done: boolean;
}

interface ProfileIdentityRailProps {
    profileData: ProfileFormSchema;
    email?: string;
    imageError?: string;
    selectedFileName?: string;
    onImageSelect: (file: File) => void;
    onImageClear?: () => void;
    readinessFields: ReadinessFieldItem[];
    completedCount: number;
    isProfileIncomplete: boolean;
    displayInitial: string;
    locationLine: string;
}

const ProfileIdentityRail: React.FC<ProfileIdentityRailProps> = ({
    profileData,
    email,
    imageError,
    selectedFileName,
    onImageSelect,
    onImageClear,
    readinessFields,
    completedCount,
    isProfileIncomplete,
    displayInitial,
    locationLine,
}) => {
    const [sessionsOpen, setSessionsOpen] = useState<boolean>(false);

    return (
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="h-20 bg-slate-900 relative">
                    <div
                        className="absolute inset-0 opacity-20"
                        style={{
                            backgroundImage: 'radial-gradient(circle at 1px 1px, #f59e0b 1px, transparent 0)',
                            backgroundSize: '16px 16px',
                        }}
                    />
                </div>

                <div className="px-6 pb-6 -mt-11 relative">
                    <div className="relative inline-block">
                        <Avatar
                            src={profileData.image || undefined}
                            alt={profileData.name || 'Customer Avatar'}
                            sx={{
                                width: 88,
                                height: 88,
                                bgcolor: '#ea580c',
                                color: '#ffffff',
                                fontSize: 32,
                                fontWeight: 800,
                                border: '4px solid #ffffff',
                                boxShadow: '0 6px 20px rgba(15, 23, 42, 0.12)',
                            }}
                        >
                            {displayInitial}
                        </Avatar>
                    </div>

                    <div className="mt-4">
                        <h2 className="text-lg font-bold text-slate-900 truncate">
                            {profileData.name || 'Add your name'}
                        </h2>
                        <p className="text-xs text-slate-500 truncate mt-0.5">{email}</p>
                    </div>

                    <div className="mt-4">
                        <ImageDropzone
                            compact
                            label="Profile Photo"
                            previewShape="circle"
                            previewUrl={profileData.image || null}
                            fileName={selectedFileName || null}
                            error={imageError}
                            previewAlt={profileData.name || 'Customer Avatar'}
                            uploadButtonLabel={profileData.image ? 'Change Photo' : 'Upload Photo'}
                            onFileSelect={onImageSelect}
                            onClear={onImageClear}
                        />
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-slate-400">Phone</span>
                            <span className="font-medium text-slate-700">
                                {profileData.phone ? String(profileData.phone) : 'Not set'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <span className="text-slate-400">Location</span>
                            <span className="font-medium text-slate-700 truncate max-w-[190px]">
                                {locationLine || 'Not set'}
                            </span>
                        </div>
                        <div className="flex items-start justify-between gap-3">
                            <span className="text-slate-400 shrink-0">Delivery</span>
                            <span className="font-medium text-slate-700 text-right line-clamp-2">
                                {profileData.address || 'No street address saved'}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Checkout Readiness</span>
                    <span className="text-xs font-semibold text-slate-500">
                        {completedCount}/{readinessFields.length}
                    </span>
                </div>

                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                        className={`h-full transition-all duration-300 rounded-full ${
                            isProfileIncomplete ? 'bg-amber-500' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${(completedCount / readinessFields.length) * 100}%` }}
                    />
                </div>

                <ul className="space-y-2 pt-1">
                    {readinessFields.map((item) => (
                        <li
                            key={item.label}
                            className="flex items-center justify-between text-xs text-slate-600"
                        >
                            <span>{item.label}</span>
                            {item.done ? (
                                <CheckCircleOutlineIcon className="text-emerald-600" sx={{ fontSize: 16 }} />
                            ) : (
                                <span className="text-[11px] font-medium text-amber-700">Missing</span>
                            )}
                        </li>
                    ))}
                </ul>

                {!isProfileIncomplete && (
                    <Link
                        to="/"
                        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-slate-50 hover:bg-orange-50 text-slate-800 hover:text-orange-700 border border-slate-200 hover:border-orange-200 text-xs font-semibold transition-colors"
                    >
                        <RestaurantMenuOutlinedIcon sx={{ fontSize: 16 }} />
                        Ready to Order — Browse Menu
                    </Link>
                )}

                <button
                    type="button"
                    onClick={() => setSessionsOpen(true)}
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                >
                    <DevicesOutlinedIcon sx={{ fontSize: 16 }} />
                    Manage Active Devices (Max 2)
                </button>
            </div>
            <ActiveSessionsModal isOpen={sessionsOpen} onClose={() => setSessionsOpen(false)} />
        </aside>
    );
};

export default ProfileIdentityRail;
