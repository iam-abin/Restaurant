import { ChangeEvent, useEffect, useState } from 'react';
import SearchIcon from '@mui/icons-material/Search';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import LocalFireDepartmentOutlinedIcon from '@mui/icons-material/LocalFireDepartmentOutlined';
import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';

import { IPublicShowcaseProduct } from '../../types';
import { IDetectedLocation } from '../../utils';
import DetectLocationButton from '../common/DetectLocationButton';

interface LandingHeroProps {
    branchSearchText: string;
    onBranchSearchTextChange: (value: string) => void;
    onBranchSearch: () => void;
    totalBranchesCount: number;
    totalProductsCount: number;
    totalCategoriesCount: number;
    bannerImages?: string[];
    spotlightProducts?: IPublicShowcaseProduct[];
    onSelectProduct: (product: IPublicShowcaseProduct) => void;
}

const LandingHero: React.FC<LandingHeroProps> = ({
    branchSearchText,
    onBranchSearchTextChange,
    onBranchSearch,
    totalBranchesCount,
    totalProductsCount,
    totalCategoriesCount,
    bannerImages = [],
    spotlightProducts = [],
    onSelectProduct,
}) => {
    const [rotationTick, setRotationTick] = useState<number>(0);

    useEffect(() => {
        if (bannerImages.length <= 1 && spotlightProducts.length <= 1) return;
        const timer = window.setInterval(() => {
            setRotationTick((prev) => prev + 1);
        }, 4000);
        return () => window.clearInterval(timer);
    }, [bannerImages.length, spotlightProducts.length]);

    const hasCustomBanners = bannerImages.length > 0;
    const activeBannerImage = hasCustomBanners ? bannerImages[rotationTick % bannerImages.length] : null;
    const activeSpotlightProduct =
        spotlightProducts.length > 0 ? spotlightProducts[rotationTick % spotlightProducts.length] : null;
    return (
        <>
            {/* Hero Section */}
            <section className="relative bg-slate-950 text-white overflow-hidden">
                <div className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-orange-500/20 blur-3xl pointer-events-none" />
                <div className="absolute -bottom-40 -left-40 w-[460px] h-[460px] rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />

                <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
                    <div className="lg:col-span-7 space-y-7">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-semibold">
                            <LocalFireDepartmentOutlinedIcon sx={{ fontSize: 16 }} />
                            Self-Order &amp; Express Kitchen Across {totalBranchesCount || 'Every'} Branch
                            {totalBranchesCount === 1 ? '' : 'es'}
                        </div>

                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-[1.08]">
                            Signature Craft.{' '}
                            <span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">
                                Zero-Wait Ordering.
                            </span>
                        </h1>

                        <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                            Explore chef-crafted burgers, crispy favorites, beverages, and
                            desserts—standardized for quality across every Restro outlet and tailored live for
                            your nearest branch.
                        </p>

                        <div className="bg-white/10 backdrop-blur-md p-2 rounded-2xl border border-white/15 flex flex-col sm:flex-row gap-2 max-w-2xl shadow-2xl">
                            <div className="relative flex-1 flex items-center">
                                <SearchIcon className="absolute left-3.5 text-slate-400" fontSize="small" />
                                <input
                                    type="text"
                                    value={branchSearchText}
                                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                        onBranchSearchTextChange(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') onBranchSearch();
                                    }}
                                    placeholder="Search nearest branch by name, city, or country..."
                                    className="w-full bg-slate-900/80 text-white placeholder-slate-400 text-sm pl-10 pr-4 py-3 rounded-xl border border-slate-700/80 focus:outline-none focus:border-amber-400"
                                />
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <DetectLocationButton
                                    label="Near Me"
                                    onDetected={(location: IDetectedLocation) => {
                                        const detectedQuery = location.city || location.country;
                                        if (detectedQuery) {
                                            onBranchSearchTextChange(detectedQuery);
                                        }
                                    }}
                                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-amber-300 border border-slate-700/80 text-xs font-semibold transition-colors shrink-0"
                                />
                                <button
                                    type="button"
                                    onClick={onBranchSearch}
                                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-bold text-sm shadow-lg shadow-orange-500/25 transition-all shrink-0"
                                >
                                    Find Branch
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4 pt-1">
                            <a
                                href="#catalog-showcase"
                                className="inline-flex items-center gap-2 text-sm font-bold text-amber-300 hover:text-amber-200 transition-colors"
                            >
                                Browse All Product Details
                                <ArrowForwardIcon sx={{ fontSize: 17 }} />
                            </a>
                            <span className="text-slate-600">&bull;</span>
                            <span className="text-xs text-slate-400">
                                <strong className="text-white">{totalProductsCount}</strong> global dishes
                                &amp; <strong className="text-white">{totalCategoriesCount}</strong> menu
                                categories
                            </span>
                        </div>
                    </div>

                    <div className="lg:col-span-5 relative flex justify-center">
                        <div className="relative w-full max-w-md">
                            <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 border border-slate-700/70 p-4 shadow-2xl">
                                {activeBannerImage ? (
                                    <img
                                        src={activeBannerImage}
                                        alt="Featured Restro Culinary Dish"
                                        className="w-full h-[360px] object-cover rounded-2xl"
                                    />
                                ) : (
                                    <div className="w-full h-[360px] rounded-2xl bg-slate-900/70 border border-dashed border-slate-700/80 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
                                        <PhotoLibraryOutlinedIcon sx={{ fontSize: 32 }} />
                                        <span>No banner image configured</span>
                                    </div>
                                )}
                            </div>

                            {activeSpotlightProduct && (
                                <button
                                    type="button"
                                    onClick={() => onSelectProduct(activeSpotlightProduct)}
                                    className="hidden sm:flex items-center gap-3 text-left absolute -bottom-5 -left-6 bg-white text-slate-900 p-3.5 rounded-2xl shadow-2xl border border-slate-200 hover:scale-[1.02] transition-transform max-w-[270px]"
                                >
                                    <img
                                        src={activeSpotlightProduct.imageUrl}
                                        alt={activeSpotlightProduct.name}
                                        className="w-12 h-12 rounded-xl object-cover shrink-0"
                                    />
                                    <div className="min-w-0">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                                            Spotlight Dish
                                        </span>
                                        <p className="text-xs font-extrabold truncate">
                                            {activeSpotlightProduct.name}
                                        </p>
                                        <p className="text-xs font-bold text-emerald-700 mt-0.5">
                                            &#8377;{activeSpotlightProduct.salePrice}
                                            {activeSpotlightProduct.categoryName
                                                ? ` • ${activeSpotlightProduct.categoryName}`
                                                : ''}
                                        </p>
                                    </div>
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            {/* Value Pillars */}
            <section className="bg-white border-b border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                        <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                            <VerifiedOutlinedIcon />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Standardized HQ Quality</h3>
                            <p className="text-xs text-slate-500 mt-1">
                                Every item is curated centrally so flavors, pricing, and standards stay
                                consistent across outlets.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                        <div className="w-11 h-11 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center shrink-0">
                            <BoltOutlinedIcon />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">
                                Self-Order &amp; Instant Checkout
                            </h3>
                            <p className="text-xs text-slate-500 mt-1">
                                Skip queues completely—customize your basket, pay securely, and pick up when
                                ready.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
                        <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <AccessTimeOutlinedIcon />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Real-Time Branch Stock</h3>
                            <p className="text-xs text-slate-500 mt-1">
                                Live availability per branch ensures you always see fresh items ready right
                                now.
                            </p>
                        </div>
                    </div>
                </div>
            </section>
        </>
    );
};

export default LandingHero;
