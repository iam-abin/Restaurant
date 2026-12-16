import { ChangeEvent, RefObject } from 'react';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import RestaurantMenuOutlinedIcon from '@mui/icons-material/RestaurantMenuOutlined';
import { ICuisineResponse } from '../../types';

export interface BranchReadinessItem {
    label: string;
    done: boolean;
}

interface BranchIdentityRailProps {
    name: string;
    locationLine: string;
    deliveryTime: number;
    previewUrl?: string;
    selectedFileName?: string;
    imageError?: string;
    fileInputRef: RefObject<HTMLInputElement>;
    onImageChange: (e: ChangeEvent<HTMLInputElement>) => void;
    readinessFields: BranchReadinessItem[];
    completedCount: number;
    isProfileIncomplete: boolean;
    cuisines: ICuisineResponse[];
}

const BranchIdentityRail: React.FC<BranchIdentityRailProps> = ({
    name,
    locationLine,
    deliveryTime,
    previewUrl,
    selectedFileName,
    imageError,
    fileInputRef,
    onImageChange,
    readinessFields,
    completedCount,
    isProfileIncomplete,
    cuisines,
}) => {
    return (
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                <div className="relative h-48 bg-slate-900">
                    {previewUrl ? (
                        <img
                            src={previewUrl}
                            alt={name || 'Branch Banner'}
                            className="w-full h-full object-cover"
                        />
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                            <StorefrontOutlinedIcon sx={{ fontSize: 38 }} />
                            <span className="text-xs font-medium">No banner uploaded</span>
                        </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                    <div className="absolute inset-x-4 bottom-3 text-white">
                        <p className="text-base font-bold truncate">{name || 'Unnamed Branch'}</p>
                        <p className="text-xs text-slate-300 truncate">
                            {locationLine || 'Location not set'}
                        </p>
                    </div>

                    <input
                        ref={fileInputRef}
                        type="file"
                        name="image"
                        accept="image/*"
                        onChange={onImageChange}
                        className="hidden"
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Upload branch banner photo"
                        aria-label="Upload branch banner photo"
                        className="absolute top-3 right-3 w-9 h-9 rounded-full bg-slate-950/80 hover:bg-emerald-600 text-white border border-white/20 flex items-center justify-center shadow transition-colors"
                    >
                        <PhotoCameraOutlinedIcon sx={{ fontSize: 17 }} />
                    </button>
                </div>

                <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Delivery SLA</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                            <AccessTimeOutlinedIcon sx={{ fontSize: 14 }} />
                            {Number(deliveryTime) > 0 ? `${deliveryTime} mins` : 'Not set'}
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-emerald-50 text-slate-800 hover:text-emerald-700 border border-slate-200 hover:border-emerald-200 transition-colors"
                    >
                        {selectedFileName ? `Selected: ${selectedFileName}` : 'Change Branch Banner'}
                    </button>
                    {imageError && <p className="text-xs text-rose-600">{imageError}</p>}
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Listing Readiness</span>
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

                {cuisines.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <RestaurantMenuOutlinedIcon sx={{ fontSize: 13 }} />
                            Assigned Cuisines
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {cuisines.map((c, idx) => (
                                <span
                                    key={`${c.cuisineId?.name || 'cuisine'}-${idx}`}
                                    className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200"
                                >
                                    {c.cuisineId?.name}
                                </span>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );
};

export default BranchIdentityRail;
