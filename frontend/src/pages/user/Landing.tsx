import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Pagination } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import StarIcon from '@mui/icons-material/Star';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';

import { getPublicCatalogShowcaseApi } from '../../api/apiMethods/menu';
import { getPublicLandingShowcaseApi } from '../../api/apiMethods';
import { useAppSelector } from '../../redux/hooks';
import { ICategoryTreeItem, IPublicShowcaseBranch, IPublicShowcaseProduct, UserRole } from '../../types';
import LandingHero from '../../components/landing/LandingHero';
import LandingProductCard from '../../components/landing/LandingProductCard';
import ProductShowcaseModal from '../../components/landing/ProductShowcaseModal';
import { LandingProductCardSkeleton } from '../../components/shimmer';

const Landing: React.FC = () => {
    const navigate = useNavigate();
    const authData = useAppSelector((store) => store.authReducer.authData);
    const isCustomer = authData?.role === UserRole.USER;

    const [branchSearchText, setBranchSearchText] = useState<string>('');
    const [products, setProducts] = useState<IPublicShowcaseProduct[]>([]);
    const [categories, setCategories] = useState<ICategoryTreeItem[]>([]);
    const [branches, setBranches] = useState<IPublicShowcaseBranch[]>([]);
    const [totalBranchesCount, setTotalBranchesCount] = useState<number>(0);
    const [totalCount, setTotalCount] = useState<number>(0);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(true);

    const [productSearch, setProductSearch] = useState<string>('');
    const [debouncedProductSearch, setDebouncedProductSearch] = useState<string>('');
    const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
    const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<string>('');
    const [featuredOnly, setFeaturedOnly] = useState<boolean>(false);
    const [page, setPage] = useState<number>(1);
    const [selectedProduct, setSelectedProduct] = useState<IPublicShowcaseProduct | null>(null);
    const [heroBannerImages, setHeroBannerImages] = useState<string[]>([]);
    const [heroSpotlightProducts, setHeroSpotlightProducts] = useState<IPublicShowcaseProduct[]>([]);

    useEffect(() => {
        const loadHeroShowcase = async () => {
            try {
                const res = await getPublicLandingShowcaseApi();
                if (res.data) {
                    setHeroBannerImages(res.data.bannerImages ?? []);
                    setHeroSpotlightProducts(res.data.spotlightProducts ?? []);
                }
            } catch {
                // Keep default hero artwork & spotlight dish fallback if unavailable
            }
        };
        void loadHeroShowcase();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedProductSearch(productSearch);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [productSearch]);

    const fetchShowcase = useCallback(async () => {
        setIsLoadingCatalog(true);
        try {
            const res = await getPublicCatalogShowcaseApi({
                page,
                limit: 6,
                search: debouncedProductSearch || undefined,
                categoryId: selectedCategoryId || undefined,
                subCategoryId: selectedSubCategoryId || undefined,
                featuredOnly,
            });
            if (res.data) {
                setProducts(res.data.products ?? []);
                setCategories(res.data.categories ?? []);
                setBranches(res.data.branches ?? []);
                setTotalBranchesCount(res.data.totalBranchesCount ?? 0);
                setTotalCount(res.data.totalCount ?? 0);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
            }
        } catch {
            // Gracefully render hero & static pillars even if API temporarily unavailable
        } finally {
            setIsLoadingCatalog(false);
        }
    }, [page, debouncedProductSearch, selectedCategoryId, selectedSubCategoryId, featuredOnly]);

    useEffect(() => {
        fetchShowcase();
    }, [fetchShowcase]);

    const activeSubCategories = useMemo(() => {
        if (!selectedCategoryId) return [];
        return categories.find((c) => c._id === selectedCategoryId)?.subCategories ?? [];
    }, [categories, selectedCategoryId]);

    const handleBranchSearch = (): void => {
        if (!branchSearchText.trim()) return;
        if (!isCustomer) {
            navigate('/auth');
            return;
        }
        navigate(`/search/${encodeURIComponent(branchSearchText.trim())}`);
    };

    const handleOrderAtBranch = (branchId: string): void => {
        setSelectedProduct(null);
        if (!isCustomer) {
            navigate('/auth');
            return;
        }
        navigate(`/user/restaurant/${branchId}`);
    };

    return (
        <div className="w-full overflow-x-hidden">
            <LandingHero
                branchSearchText={branchSearchText}
                onBranchSearchTextChange={setBranchSearchText}
                onBranchSearch={handleBranchSearch}
                totalBranchesCount={totalBranchesCount}
                totalProductsCount={totalCount}
                totalCategoriesCount={categories.length}
                bannerImages={heroBannerImages}
                spotlightProducts={heroSpotlightProducts}
                onSelectProduct={setSelectedProduct}
            />

            {/* Full Product Catalog & Details Showcase */}
            <section id="catalog-showcase" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                    <div>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-100 text-orange-700 border border-orange-200 mb-3">
                            <FastfoodOutlinedIcon sx={{ fontSize: 15 }} />
                            Complete Menu Showcase
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
                            Discover Every Dish in Detail
                        </h2>
                        <p className="text-sm text-slate-600 mt-2 max-w-2xl">
                            Filter by category or subcategory, inspect detailed descriptions and discounts,
                            and see live availability across branches.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <div className="relative">
                            <SearchIcon className="absolute left-3 top-2.5 text-slate-400" fontSize="small" />
                            <input
                                type="text"
                                value={productSearch}
                                onChange={(e) => setProductSearch(e.target.value)}
                                placeholder="Filter dishes by name..."
                                className="pl-9 pr-4 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-orange-500 w-60"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setFeaturedOnly((prev) => !prev);
                                setPage(1);
                            }}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                                featuredOnly
                                    ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                        >
                            <StarIcon sx={{ fontSize: 15 }} />
                            Featured Only
                        </button>
                    </div>
                </div>

                {/* Category & Subcategory Tabs */}
                <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedCategoryId('');
                                setSelectedSubCategoryId('');
                                setPage(1);
                            }}
                            className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                                !selectedCategoryId
                                    ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                            }`}
                        >
                            All Categories
                        </button>
                        {categories.map((cat) => (
                            <button
                                key={cat._id}
                                type="button"
                                onClick={() => {
                                    setSelectedCategoryId(cat._id);
                                    setSelectedSubCategoryId('');
                                    setPage(1);
                                }}
                                className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                                    selectedCategoryId === cat._id
                                        ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                                }`}
                            >
                                {cat.name}
                            </button>
                        ))}
                    </div>

                    {activeSubCategories.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pl-1">
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
                                Subcategories:
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedSubCategoryId('');
                                    setPage(1);
                                }}
                                className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                                    !selectedSubCategoryId
                                        ? 'bg-orange-500 text-white border-orange-500'
                                        : 'bg-white text-slate-600 border-slate-200 hover:border-orange-300'
                                }`}
                            >
                                All
                            </button>
                            {activeSubCategories.map((sub) => (
                                <button
                                    key={sub._id}
                                    type="button"
                                    onClick={() => {
                                        setSelectedSubCategoryId(sub._id);
                                        setPage(1);
                                    }}
                                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                                        selectedSubCategoryId === sub._id
                                            ? 'bg-orange-500 text-white border-orange-500'
                                            : 'bg-white text-slate-600 border-slate-200 hover:border-orange-300'
                                    }`}
                                >
                                    {sub.name}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                {/* Product Showcase Grid */}
                {isLoadingCatalog ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {Array.from({ length: 6 }).map((_, idx) => (
                            <LandingProductCardSkeleton key={idx} />
                        ))}
                    </div>
                ) : products.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                        <FastfoodOutlinedIcon className="text-slate-400 mb-3" sx={{ fontSize: 44 }} />
                        <h3 className="text-base font-bold text-slate-900">No dishes match this filter</h3>
                        <p className="text-xs text-slate-500 mt-1">
                            Products published by Super Admin will appear here automatically.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {products.map((product) => (
                                <LandingProductCard
                                    key={product._id}
                                    product={product}
                                    onSelect={setSelectedProduct}
                                />
                            ))}
                        </div>

                        {totalPages > 1 && (
                            <div className="flex justify-center pt-4">
                                <Pagination
                                    shape="rounded"
                                    color="primary"
                                    count={totalPages}
                                    page={page}
                                    onChange={(_e, nextPage) => setPage(nextPage)}
                                />
                            </div>
                        )}
                    </>
                )}
            </section>

            {/* Active Branches Spotlight */}
            {branches.length > 0 && (
                <section className="bg-slate-900 text-white py-14">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                            <div>
                                <h2 className="text-2xl sm:text-3xl font-black">Our Active Branches</h2>
                                <p className="text-xs text-slate-400 mt-1">
                                    Select a branch to browse its live menu and place a self-order.
                                </p>
                            </div>
                            {!isCustomer && (
                                <Link
                                    to="/auth"
                                    className="text-xs font-bold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1"
                                >
                                    Sign in to order <ArrowForwardIcon sx={{ fontSize: 15 }} />
                                </Link>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {branches.map((branch) => (
                                <button
                                    key={branch._id}
                                    type="button"
                                    onClick={() => handleOrderAtBranch(branch._id)}
                                    className="text-left p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 hover:border-amber-400/60 hover:bg-slate-800 transition-all group"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-11 h-11 rounded-xl bg-amber-400/15 text-amber-400 flex items-center justify-center shrink-0 overflow-hidden">
                                            {branch.imageUrl ? (
                                                <img
                                                    src={branch.imageUrl}
                                                    alt={branch.name}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <StorefrontOutlinedIcon />
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-bold text-white truncate group-hover:text-amber-300 transition-colors">
                                                {branch.name}
                                            </p>
                                            <p className="text-xs text-slate-400 truncate mt-0.5">
                                                {branch.city
                                                    ? `${branch.city}, ${branch.country}`
                                                    : 'Restro Outlet'}
                                            </p>
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </div>
                </section>
            )}

            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="rounded-3xl bg-white border border-slate-200/90 shadow-sm p-7 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-1.5 max-w-2xl">
                        <p className="text-xs font-bold uppercase tracking-widest text-orange-600">
                            {isCustomer ? 'Customer Support' : 'Get in Touch'}
                        </p>
                        <h2 className="text-2xl font-black text-slate-900">
                            {isCustomer
                                ? 'Need help with an order or refund?'
                                : 'Questions, feedback, or partner inquiries?'}
                        </h2>
                        <p className="text-sm text-slate-500">
                            {isCustomer
                                ? 'Raise a dedicated support ticket tied to your account and track live responses from our Super Admin desk.'
                                : 'Reach out through our Contact Us page and the Restro team will follow up directly.'}
                        </p>
                    </div>
                    <Link
                        to={isCustomer ? '/raise-ticket' : '/contact-us'}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-orange-600 text-white text-xs font-bold shadow-sm transition-colors shrink-0"
                    >
                        <span>{isCustomer ? 'Raise a Ticket' : 'Contact Us'}</span>
                        <ArrowForwardIcon sx={{ fontSize: 16 }} />
                    </Link>
                </div>
            </section>

            <ProductShowcaseModal
                open={Boolean(selectedProduct)}
                product={selectedProduct}
                onClose={() => setSelectedProduct(null)}
                onOrderAtBranch={handleOrderAtBranch}
            />
        </div>
    );
};

export default Landing;
