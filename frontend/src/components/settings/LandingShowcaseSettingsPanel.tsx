import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircularProgress } from '@mui/material';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined';
import ArrowForwardOutlinedIcon from '@mui/icons-material/ArrowForwardOutlined';
import DragIndicatorOutlinedIcon from '@mui/icons-material/DragIndicatorOutlined';
import {
    getAdminProductsApi,
    getPlatformLandingShowcaseApi,
    updatePlatformLandingShowcaseApi,
    uploadFileDirectlyToS3,
} from '../../api/apiMethods';
import {
    IAdminProductItem,
    LandingBannerSlotInput,
    MAX_LANDING_BANNER_IMAGES,
    MAX_LANDING_SPOTLIGHT_DISHES,
} from '../../types';
import { hotToastMessage } from '../../utils';
import ApiErrorState from '../common/ApiErrorState';
import ImageDropzone from '../common/ImageDropzone';
import LandingPreviewScreen from './LandingPreviewScreen';
import SpotlightDishPicker from './SpotlightDishPicker';

interface IBannerSlotDraft {
    existingUrl?: string;
    file?: File;
    previewUrl?: string;
    fileName?: string;
}

const createEmptySlots = (urls: string[] = []): IBannerSlotDraft[] =>
    Array.from({ length: MAX_LANDING_BANNER_IMAGES }, (_, idx) => {
        const url = urls[idx];
        return url ? { existingUrl: url, previewUrl: url, fileName: `Banner ${idx + 1}` } : {};
    });

const revokeSlotBlobUrl = (slot: IBannerSlotDraft): void => {
    if (slot.file && slot.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(slot.previewUrl);
    }
};

const LandingShowcaseSettingsPanel: React.FC = () => {
    const [loading, setLoading] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const [baselineBannerUrls, setBaselineBannerUrls] = useState<string[]>([]);
    const [baselineSpotlightIds, setBaselineSpotlightIds] = useState<string[]>([]);

    const [slots, setSlots] = useState<IBannerSlotDraft[]>(() => createEmptySlots());
    const [selectedDishIds, setSelectedDishIds] = useState<string[]>([]);
    const [availableDishes, setAvailableDishes] = useState<IAdminProductItem[]>([]);
    const [dishSearch, setDishSearch] = useState<string>('');
    const [previewTick, setPreviewTick] = useState<number>(0);
    const [draggedSlotIndex, setDraggedSlotIndex] = useState<number | null>(null);
    const [dragOverSlotIndex, setDragOverSlotIndex] = useState<number | null>(null);

    const slotsRef = useRef<IBannerSlotDraft[]>(slots);
    slotsRef.current = slots;

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [showcaseRes, productsRes] = await Promise.all([
                getPlatformLandingShowcaseApi(),
                getAdminProductsApi({ page: 1, limit: 100, status: 'active' }),
            ]);

            const bannerUrls = showcaseRes.data?.bannerImages ?? [];
            const spotlightIds = showcaseRes.data?.spotlightProductIds ?? [];
            const dishes = (productsRes.data?.products ?? []).filter((p) => !p.isClosed);

            setBaselineBannerUrls(bannerUrls);
            setBaselineSpotlightIds(spotlightIds);
            setSlots((prev) => {
                prev.forEach(revokeSlotBlobUrl);
                return createEmptySlots(bannerUrls);
            });
            setSelectedDishIds(spotlightIds);
            setAvailableDishes(dishes);
            setPreviewTick(0);
        } catch (err: unknown) {
            setError((err as Error).message || 'Unable to load landing showcase settings.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    useEffect(() => {
        return () => {
            slotsRef.current.forEach(revokeSlotBlobUrl);
        };
    }, []);

    const activePreviewBanners = useMemo(
        () => slots.map((slot) => slot.previewUrl).filter((url): url is string => Boolean(url)),
        [slots],
    );

    const dishById = useMemo(() => {
        const map = new Map<string, IAdminProductItem>();
        for (const dish of availableDishes) map.set(dish._id, dish);
        return map;
    }, [availableDishes]);

    const selectedDishes = useMemo(
        () =>
            selectedDishIds
                .map((id) => dishById.get(id))
                .filter((dish): dish is IAdminProductItem => Boolean(dish)),
        [selectedDishIds, dishById],
    );

    useEffect(() => {
        if (activePreviewBanners.length <= 1 && selectedDishes.length <= 1) return;
        const timer = window.setInterval(() => setPreviewTick((prev) => prev + 1), 3500);
        return () => window.clearInterval(timer);
    }, [activePreviewBanners.length, selectedDishes.length]);

    const handleSlotFileSelect = (index: number, file: File): void => {
        const objectUrl = URL.createObjectURL(file);
        setSlots((prev) => {
            const next = [...prev];
            revokeSlotBlobUrl(next[index]);
            next[index] = { file, previewUrl: objectUrl, fileName: file.name };
            return next;
        });
    };

    const handleSlotClear = (index: number): void => {
        setSlots((prev) => {
            const next = [...prev];
            revokeSlotBlobUrl(next[index]);
            next[index] = {};
            return next;
        });
    };

    const handleMoveSlot = (index: number, direction: -1 | 1): void => {
        const target = index + direction;
        if (target < 0 || target >= MAX_LANDING_BANNER_IMAGES) return;
        setSlots((prev) => {
            const next = [...prev];
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });
    };

    const handleReorderSlot = (fromIndex: number, toIndex: number): void => {
        if (fromIndex === toIndex) return;
        setSlots((prev) => {
            const next = [...prev];
            const [moved] = next.splice(fromIndex, 1);
            next.splice(toIndex, 0, moved);
            return next;
        });
    };

    const handleToggleDish = (dishId: string): void => {
        setSelectedDishIds((prev) => {
            if (prev.includes(dishId)) return prev.filter((id) => id !== dishId);
            if (prev.length >= MAX_LANDING_SPOTLIGHT_DISHES) {
                hotToastMessage(
                    `You can select at most ${MAX_LANDING_SPOTLIGHT_DISHES} spotlight dishes`,
                    'error',
                );
                return prev;
            }
            return [...prev, dishId];
        });
    };

    const handleMoveDish = (index: number, direction: -1 | 1): void => {
        const target = index + direction;
        if (target < 0 || target >= selectedDishIds.length) return;
        setSelectedDishIds((prev) => {
            const next = [...prev];
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });
    };

    const handleResetDraft = (): void => {
        setSlots((prev) => {
            prev.forEach(revokeSlotBlobUrl);
            return createEmptySlots(baselineBannerUrls);
        });
        setSelectedDishIds(baselineSpotlightIds);
        setPreviewTick(0);
    };

    const handleClearBannersToDefault = (): void => {
        setSlots((prev) => {
            prev.forEach(revokeSlotBlobUrl);
            return createEmptySlots([]);
        });
    };

    const hasUnsavedChanges = useMemo(() => {
        const draftKey = slots
            .filter((s) => Boolean(s.file || s.existingUrl))
            .map((s) => (s.file ? `file:${s.file.name}:${s.file.size}` : `url:${s.existingUrl}`));
        const baselineKey = baselineBannerUrls.map((u) => `url:${u}`);
        return (
            JSON.stringify(draftKey) !== JSON.stringify(baselineKey) ||
            JSON.stringify(selectedDishIds) !== JSON.stringify(baselineSpotlightIds)
        );
    }, [slots, baselineBannerUrls, selectedDishIds, baselineSpotlightIds]);

    const handleSave = async (): Promise<void> => {
        setSaving(true);
        try {
            const formData = new FormData();
            const bannerSlots: LandingBannerSlotInput[] = [];

            for (const slot of slots) {
                if (slot.file) {
                    const s3Result = await uploadFileDirectlyToS3('banners', slot.file);
                    bannerSlots.push({ kind: 'existing', url: s3Result.fileUrl });
                } else if (slot.existingUrl) {
                    bannerSlots.push({ kind: 'existing', url: slot.existingUrl });
                }
            }

            formData.append('bannerSlots', JSON.stringify(bannerSlots));
            formData.append('spotlightProductIds', JSON.stringify(selectedDishIds));

            const res = await updatePlatformLandingShowcaseApi(formData);
            const savedBanners = res.data?.bannerImages ?? [];
            const savedSpotlightIds = res.data?.spotlightProductIds ?? [];

            setBaselineBannerUrls(savedBanners);
            setBaselineSpotlightIds(savedSpotlightIds);
            setSlots((prev) => {
                prev.forEach(revokeSlotBlobUrl);
                return createEmptySlots(savedBanners);
            });
            setSelectedDishIds(savedSpotlightIds);
            hotToastMessage(res.message || 'Landing banner & spotlight dishes saved', 'success');
        } catch (err: unknown) {
            hotToastMessage((err as Error).message || 'Failed to update landing showcase', 'error');
        } finally {
            setSaving(false);
        }
    };

    const filteredDishes = useMemo(() => {
        const q = dishSearch.trim().toLowerCase();
        if (!q) return availableDishes;
        return availableDishes.filter(
            (dish) =>
                dish.name.toLowerCase().includes(q) ||
                (dish.categoryName || '').toLowerCase().includes(q) ||
                dish.cuisine.toLowerCase().includes(q),
        );
    }, [availableDishes, dishSearch]);

    if (loading) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 flex justify-center items-center gap-3 text-sm text-slate-500">
                <CircularProgress size={22} />
                <span>Loading landing banner &amp; spotlight settings...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-white rounded-2xl border border-rose-200 shadow-sm">
                <ApiErrorState message={error} onRetry={loadData} />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center shrink-0">
                        <PhotoLibraryOutlinedIcon />
                    </div>
                    <div>
                        <h2 className="text-xl font-extrabold text-slate-900">
                            Landing Banner &amp; Spotlight Dishes
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                            Configure up to {MAX_LANDING_BANNER_IMAGES} landing banner images (cycled one by
                            one inside the hero square) and select up to {MAX_LANDING_SPOTLIGHT_DISHES}{' '}
                            Spotlight Dishes.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                        type="button"
                        onClick={() => void loadData()}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer transition-colors"
                    >
                        <RefreshOutlinedIcon sx={{ fontSize: 16 }} />
                        Refresh
                    </button>
                    {hasUnsavedChanges && (
                        <button
                            type="button"
                            onClick={handleResetDraft}
                            disabled={saving}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer transition-colors"
                        >
                            <RestartAltOutlinedIcon sx={{ fontSize: 16 }} />
                            Discard
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={saving || !hasUnsavedChanges}
                        onClick={handleSave}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                        {saving ? (
                            <CircularProgress size={14} color="inherit" />
                        ) : (
                            <SaveOutlinedIcon sx={{ fontSize: 16 }} />
                        )}
                        {saving ? 'Saving...' : 'Save Showcase'}
                    </button>
                </div>
            </section>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <section className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="text-base font-extrabold text-slate-900">
                                Banner Square Images (Max {MAX_LANDING_BANNER_IMAGES})
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Upload up to 4 images and drag slide cards (or use arrows) to change display
                                order.
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {activePreviewBanners.length} / {MAX_LANDING_BANNER_IMAGES} configured
                            </span>
                            {activePreviewBanners.length > 0 && (
                                <button
                                    type="button"
                                    disabled={saving}
                                    onClick={handleClearBannersToDefault}
                                    className="text-xs font-semibold px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 border border-rose-200 cursor-pointer transition-colors"
                                >
                                    Clear All
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {slots.map((slot, index) => {
                            const isDraggingThis = draggedSlotIndex === index;
                            const isDropTarget =
                                dragOverSlotIndex === index &&
                                draggedSlotIndex !== null &&
                                draggedSlotIndex !== index;

                            return (
                                <div
                                    key={index}
                                    draggable={!saving}
                                    onDragStart={(e) => {
                                        if (saving) return;
                                        setDraggedSlotIndex(index);
                                        e.dataTransfer.effectAllowed = 'move';
                                        e.dataTransfer.setData('application/x-banner-slot', String(index));
                                    }}
                                    onDragOver={(e) => {
                                        if (draggedSlotIndex === null) return;
                                        e.preventDefault();
                                        e.dataTransfer.dropEffect = 'move';
                                        if (dragOverSlotIndex !== index) {
                                            setDragOverSlotIndex(index);
                                        }
                                    }}
                                    onDrop={(e) => {
                                        if (draggedSlotIndex === null) return;
                                        e.preventDefault();
                                        handleReorderSlot(draggedSlotIndex, index);
                                        setDraggedSlotIndex(null);
                                        setDragOverSlotIndex(null);
                                    }}
                                    onDragEnd={() => {
                                        setDraggedSlotIndex(null);
                                        setDragOverSlotIndex(null);
                                    }}
                                    className={`rounded-2xl border p-3 space-y-2.5 transition-all ${
                                        isDropTarget
                                            ? 'border-indigo-500 ring-2 ring-indigo-500/25 bg-indigo-50/40 scale-[1.01]'
                                            : isDraggingThis
                                              ? 'opacity-50 border-indigo-400 bg-slate-100'
                                              : 'border-slate-200 bg-slate-50/70'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing">
                                        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-800">
                                            <DragIndicatorOutlinedIcon
                                                className="text-slate-400"
                                                sx={{ fontSize: 15 }}
                                            />
                                            Slide #{index + 1}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            <button
                                                type="button"
                                                disabled={index === 0 || saving}
                                                onClick={() => handleMoveSlot(index, -1)}
                                                title="Move earlier"
                                                className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
                                            >
                                                <ArrowBackOutlinedIcon sx={{ fontSize: 14 }} />
                                            </button>
                                            <button
                                                type="button"
                                                disabled={index === MAX_LANDING_BANNER_IMAGES - 1 || saving}
                                                onClick={() => handleMoveSlot(index, 1)}
                                                title="Move later"
                                                className="p-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 disabled:opacity-35 cursor-pointer"
                                            >
                                                <ArrowForwardOutlinedIcon sx={{ fontSize: 14 }} />
                                            </button>
                                        </div>
                                    </div>

                                    <ImageDropzone
                                        compact
                                        previewShape="banner"
                                        previewUrl={slot.previewUrl}
                                        fileName={slot.fileName}
                                        previewAlt={`Landing banner slide ${index + 1}`}
                                        uploadButtonLabel={`Choose Slide ${index + 1}`}
                                        disabled={saving}
                                        onFileSelect={(file) => handleSlotFileSelect(index, file)}
                                        onClear={slot.previewUrl ? () => handleSlotClear(index) : undefined}
                                    />
                                </div>
                            );
                        })}
                    </div>
                </section>

                <LandingPreviewScreen
                    bannerUrls={activePreviewBanners}
                    spotlightDishes={selectedDishes}
                    tick={previewTick}
                    onPrev={() => setPreviewTick((prev) => (prev <= 0 ? 11 : prev - 1))}
                    onNext={() => setPreviewTick((prev) => prev + 1)}
                />
            </div>

            <SpotlightDishPicker
                selectedDishIds={selectedDishIds}
                selectedDishes={selectedDishes}
                filteredDishes={filteredDishes}
                dishSearch={dishSearch}
                disabled={saving}
                onSearchChange={setDishSearch}
                onToggleDish={handleToggleDish}
                onMoveDish={handleMoveDish}
            />
        </div>
    );
};

export default LandingShowcaseSettingsPanel;
