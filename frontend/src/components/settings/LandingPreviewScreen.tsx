import React from 'react';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import { IAdminProductItem } from '../../types';

interface LandingPreviewScreenProps {
    bannerUrls: string[];
    spotlightDishes: IAdminProductItem[];
    tick: number;
    onPrev: () => void;
    onNext: () => void;
}

const LandingPreviewScreen: React.FC<LandingPreviewScreenProps> = ({
    bannerUrls,
    spotlightDishes,
    tick,
    onPrev,
    onNext,
}) => {
    const previewBannerSrc = bannerUrls.length > 0 ? bannerUrls[tick % bannerUrls.length] : null;
    const previewDish = spotlightDishes.length > 0 ? spotlightDishes[tick % spotlightDishes.length] : null;

    return (
        <section className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
                <div>
                    <h3 className="text-sm font-bold text-slate-900">Landing Square Preview</h3>
                    <p className="text-xs text-slate-500">
                        Small preview showing slide rotation &amp; Spotlight Dish card.
                    </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    <AutoAwesomeOutlinedIcon sx={{ fontSize: 13 }} />
                    Auto Cycles
                </span>
            </div>

            <div
                className="rounded-2xl border border-slate-800 p-4 sm:p-5 relative overflow-hidden"
                style={{
                    background:
                        'radial-gradient(circle at top right, rgba(249, 115, 22, 0.18), transparent 45%), #020617',
                }}
            >
                <div className="relative max-w-[270px] mx-auto pb-4">
                    <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 border border-slate-700/70 p-3 shadow-2xl">
                        {previewBannerSrc ? (
                            <img
                                src={previewBannerSrc}
                                alt="Landing hero banner preview"
                                className="w-full h-[210px] rounded-xl object-cover transition-all duration-500"
                            />
                        ) : (
                            <div className="w-full h-[210px] rounded-xl bg-slate-900/70 border border-dashed border-slate-700/80 flex flex-col items-center justify-center gap-1.5 text-slate-400 text-[11px]">
                                <PhotoLibraryOutlinedIcon sx={{ fontSize: 26 }} />
                                <span>No banner image</span>
                            </div>
                        )}
                    </div>

                    {previewDish && (
                        <div className="flex items-center gap-2.5 text-left -mt-7 ml-2 mr-6 relative z-10 bg-white text-slate-900 p-2.5 rounded-xl shadow-xl border border-slate-200">
                            <img
                                src={previewDish.imageUrl}
                                alt={previewDish.name}
                                className="w-10 h-10 rounded-lg object-cover shrink-0"
                            />
                            <div className="min-w-0">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-orange-600 block leading-none">
                                    Spotlight Dish
                                </span>
                                <p className="text-[11px] font-extrabold truncate mt-0.5">
                                    {previewDish.name}
                                </p>
                                <p className="text-[10px] font-bold text-emerald-700">
                                    &#8377;{previewDish.salePrice}
                                    {previewDish.categoryName ? ` • ${previewDish.categoryName}` : ''}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                <div className="mt-2 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-300">
                    <span>
                        Banner:{' '}
                        {bannerUrls.length > 0
                            ? `${(tick % bannerUrls.length) + 1}/${bannerUrls.length}`
                            : 'None'}
                    </span>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={onPrev}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                            Prev
                        </button>
                        <button
                            type="button"
                            onClick={onNext}
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                        >
                            Next
                        </button>
                    </div>
                    <span>
                        Spotlight:{' '}
                        {spotlightDishes.length > 0
                            ? `${(tick % spotlightDishes.length) + 1}/${spotlightDishes.length}`
                            : 'None'}
                    </span>
                </div>
            </div>
        </section>
    );
};

export default LandingPreviewScreen;
