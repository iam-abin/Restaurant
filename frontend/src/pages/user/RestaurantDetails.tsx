import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import LocalFireDepartmentOutlinedIcon from '@mui/icons-material/LocalFireDepartmentOutlined';
import SearchIcon from '@mui/icons-material/Search';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import RestaurantMenuOutlinedIcon from '@mui/icons-material/RestaurantMenuOutlined';
import ErrorOutlineOutlinedIcon from '@mui/icons-material/ErrorOutlineOutlined';

import {
    IBranchFeatureSettings,
    IBranchTimingInfo,
    ICuisineResponse1,
    IMenu,
    IResponse,
    IRestaurantResponse2,
    IRestaurantResult,
} from '../../types';
import { addToCartApi, getARestaurantApi, getPublicBranchFeaturesApi } from '../../api/apiMethods';
import MenuCard from '../../components/cards/MenuCard';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { hotToastMessage } from '../../utils';
import { fetchMenus } from '../../redux/thunk/menusThunk';
import usePagination from '../../hooks/usePagination';
import PaginationButtons from '../../components/pagination/PaginationButtons';
import { BranchHeaderSkeleton, MenuCardSkeleton } from '../../components/shimmer';
import { DEFAULT_LIMIT_VALUE } from '../../constants';

type CuisineState = {
    cuisineId: ICuisineResponse1;
};

const RestaurantDetails: React.FC = () => {
    const { restaurantId } = useParams();
    const dispatch = useAppDispatch();
    const [restaurant, setRestaurant] = useState<IRestaurantResponse2 | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const { currentPage, handlePageChange, totalNumberOfPages, setTotalNumberOfPages } = usePagination({});
    const {
        menusData: menus,
        status: menusStatus,
        error: menusError,
    } = useAppSelector((state) => state.menusReducer);

    const [cartItemsCount, setCartItemsCount] = useState<number>(0);
    const [cuisines, setCuisines] = useState<CuisineState[]>([]);
    const [branchTiming, setBranchTiming] = useState<IBranchTimingInfo | null>(null);
    const [branchFeatures, setBranchFeatures] = useState<IBranchFeatureSettings | null>(null);
    const [dishQuery, setDishQuery] = useState<string>('');
    const [selectedCategory, setSelectedCategory] = useState<string>('');
    const [featuredOnly, setFeaturedOnly] = useState<boolean>(false);

    const addItemToCartHandler = async (menuItemId: string): Promise<void> => {
        if (!restaurantId) return;
        try {
            const response: IResponse = await addToCartApi(menuItemId, restaurantId);
            hotToastMessage(response.message, 'success');
            setCartItemsCount((count) => count + 1);
        } catch (error: unknown) {
            hotToastMessage((error as Error).message, 'error');
        }
    };

    useEffect(() => {
        if (!restaurantId) return;
        let isMounted = true;
        (async () => {
            setIsLoading(true);
            try {
                const [response, featuresRes] = await Promise.all([
                    getARestaurantApi(restaurantId),
                    getPublicBranchFeaturesApi(restaurantId).catch(() => null),
                ]);
                if (!isMounted) return;
                const result = response.data as IRestaurantResult;
                setRestaurant(result.restaurant);
                setCuisines(result.restaurantCuisines ?? []);
                setCartItemsCount(result.cartItemsCount ?? 0);
                setBranchTiming(result.timing ?? null);
                if (featuresRes?.data) {
                    setBranchFeatures(featuresRes.data.effectiveFeatures);
                }
            } catch {
                if (isMounted) {
                    setRestaurant(null);
                }
            } finally {
                if (isMounted) {
                    setIsLoading(false);
                }
            }
        })();
        return () => {
            isMounted = false;
        };
    }, [restaurantId]);

    useEffect(() => {
        if (restaurantId) {
            dispatch(
                fetchMenus({
                    restaurantId,
                    setTotalNumberOfPages,
                    currentPage,
                    limit: DEFAULT_LIMIT_VALUE,
                }),
            );
        }
    }, [dispatch, restaurantId, currentPage, setTotalNumberOfPages]);

    const validMenus = useMemo(() => {
        if (!menus) return [];
        return menus.filter((menu): menu is IMenu =>
            Boolean(menu && '_id' in menu && 'name' in menu && 'price' in menu && 'description' in menu),
        );
    }, [menus]);

    const categoryOptions = useMemo(() => {
        const names = new Set<string>();
        validMenus.forEach((m) => {
            if (typeof m.categoryId === 'object' && m.categoryId?.name) {
                names.add(m.categoryId.name);
            }
        });
        return Array.from(names);
    }, [validMenus]);

    const filteredMenus = useMemo(() => {
        const q = dishQuery.trim().toLowerCase();
        return validMenus.filter((m) => {
            if (featuredOnly && !m.featured) return false;
            if (
                selectedCategory &&
                (typeof m.categoryId !== 'object' || m.categoryId?.name !== selectedCategory)
            ) {
                return false;
            }
            if (
                q &&
                !m.name.toLowerCase().includes(q) &&
                !m.description.toLowerCase().includes(q) &&
                !m.cuisine?.toLowerCase().includes(q)
            ) {
                return false;
            }
            return true;
        });
    }, [validMenus, dishQuery, selectedCategory, featuredOnly]);

    const branchTitle = restaurant?.name || restaurant?.ownerId?.name || 'Restro Outlet';
    const branchLocation = [restaurant?.addressId?.city, restaurant?.addressId?.country]
        .filter(Boolean)
        .join(', ');
    const hasRestaurantImage = Boolean(restaurant?.imageUrl?.trim());

    const branchHeaderContent = (
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/30">
                        <AccessTimeOutlinedIcon sx={{ fontSize: 14 }} />
                        Ready in ~{restaurant?.deliveryTime || 25} mins
                    </span>
                    {branchTiming && (
                        <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border ${
                                branchTiming.isOpenToday && branchTiming.todayTiming
                                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                                    : 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                            }`}
                        >
                            {branchTiming.todayHoliday
                                ? `Holiday Today: ${branchTiming.todayHoliday.reason}`
                                : branchTiming.todayTiming?.isOpen
                                  ? `Today: ${branchTiming.todayTiming.openTime} – ${branchTiming.todayTiming.closeTime}`
                                  : 'Closed Today'}
                        </span>
                    )}
                    {branchLocation && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 text-slate-200">
                            <LocationOnOutlinedIcon sx={{ fontSize: 14 }} />
                            {branchLocation}
                        </span>
                    )}
                </div>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight">{branchTitle}</h1>
                {cuisines.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {cuisines.map((c, idx) => (
                            <span
                                key={c.cuisineId?._id || idx}
                                className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/15 text-white backdrop-blur-sm"
                            >
                                {c.cuisineId?.name}
                            </span>
                        ))}
                    </div>
                )}
            </div>

            {branchFeatures && !branchFeatures.cartEnabled ? (
                <span className="inline-flex items-center px-4 py-2.5 rounded-2xl bg-white/10 text-amber-300 border border-white/20 text-xs font-bold shrink-0">
                    Ordering Currently Paused
                </span>
            ) : (
                <Link
                    to={`/cart/${restaurantId}`}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-bold text-sm shadow-lg shadow-orange-500/25 transition-all shrink-0"
                >
                    <ShoppingBagOutlinedIcon fontSize="small" />
                    <span>View Cart ({cartItemsCount})</span>
                </Link>
            )}
        </div>
    );

    return (
        <div className="py-8 pb-24 space-y-8">
            {/* Branch Header: Shows cover photo ONLY when restaurant has an imageUrl */}
            {isLoading && !restaurant ? (
                <BranchHeaderSkeleton />
            ) : hasRestaurantImage ? (
                <section className="relative rounded-3xl overflow-hidden bg-slate-950 text-white shadow-xl border border-slate-800">
                    <img
                        src={restaurant?.imageUrl}
                        alt={branchTitle}
                        className="w-full h-56 sm:h-72 object-cover opacity-55"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">{branchHeaderContent}</div>
                </section>
            ) : (
                <section className="rounded-3xl bg-slate-950 text-white p-6 sm:p-8 shadow-xl border border-slate-800">
                    {branchHeaderContent}
                </section>
            )}

            {branchTiming?.todayHoliday && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 px-5 py-3.5 text-sm text-rose-900 flex items-center gap-3">
                    <ErrorOutlineOutlinedIcon className="text-rose-600 shrink-0" fontSize="small" />
                    <div>
                        <span className="font-bold">Branch Closed for Holiday:</span>{' '}
                        <span>{branchTiming.todayHoliday.reason}</span>
                    </div>
                </div>
            )}

            {branchTiming?.weeklyTiming && branchTiming.weeklyTiming.length > 0 && (
                <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                    <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-1.5">
                        <AccessTimeOutlinedIcon fontSize="small" className="text-orange-600" />
                        Weekly Opening Hours
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
                        {branchTiming.weeklyTiming.map((slot) => (
                            <div
                                key={slot.day}
                                className={`rounded-xl border px-3 py-2 text-xs ${
                                    slot.isOpen
                                        ? 'bg-slate-50 border-slate-200 text-slate-800'
                                        : 'bg-rose-50/50 border-rose-200 text-rose-700'
                                }`}
                            >
                                <p className="font-bold capitalize">{slot.day.slice(0, 3)}</p>
                                <p className="mt-0.5 text-[11px]">
                                    {slot.isOpen ? `${slot.openTime} – ${slot.closeTime}` : 'Closed'}
                                </p>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {/* Menu Toolbar & Filters */}
            <section className="space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                            Fresh From Our Kitchen
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Tap any dish below to add directly to your self-order basket.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative">
                            <SearchIcon className="absolute left-3 top-2.5 text-slate-400" fontSize="small" />
                            <input
                                type="text"
                                value={dishQuery}
                                onChange={(e) => setDishQuery(e.target.value)}
                                placeholder="Search dishes..."
                                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-orange-500 w-56"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => setFeaturedOnly((prev) => !prev)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                                featuredOnly
                                    ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                        >
                            <LocalFireDepartmentOutlinedIcon sx={{ fontSize: 15 }} />
                            Bestsellers
                        </button>
                    </div>
                </div>

                {categoryOptions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setSelectedCategory('')}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                                !selectedCategory
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                            }`}
                        >
                            All Items
                        </button>
                        {categoryOptions.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                                    selectedCategory === cat
                                        ? 'bg-slate-900 text-white border-slate-900'
                                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                )}

                {/* Appetizing Food Grid */}
                {isLoading && validMenus.length === 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {Array.from({ length: 3 }).map((_, idx) => (
                            <MenuCardSkeleton key={idx} />
                        ))}
                    </div>
                ) : menusStatus === 'failed' ? (
                    <div className="bg-white rounded-3xl border border-rose-200 p-12 text-center space-y-2">
                        <ErrorOutlineOutlinedIcon className="text-rose-500 mb-1" sx={{ fontSize: 40 }} />
                        <p className="text-base font-bold text-slate-800">Something went wrong</p>
                        <p className="text-xs text-slate-500">
                            {menusError || 'Unable to load menu items right now.'}
                        </p>
                    </div>
                ) : filteredMenus.length > 0 ? (
                    <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredMenus.map((menu) => (
                                <MenuCard
                                    key={menu._id}
                                    menu={menu}
                                    cartDisabled={Boolean(branchFeatures && !branchFeatures.cartEnabled)}
                                    addItemToCartHandler={addItemToCartHandler}
                                />
                            ))}
                        </div>

                        {totalNumberOfPages > 1 && (
                            <div className="flex justify-center pt-4">
                                <PaginationButtons
                                    handlePageChange={handlePageChange}
                                    numberOfPages={totalNumberOfPages}
                                    currentPage={currentPage}
                                />
                            </div>
                        )}
                    </>
                ) : (
                    <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center">
                        <RestaurantMenuOutlinedIcon className="text-slate-300 mb-2" sx={{ fontSize: 44 }} />
                        <p className="text-base font-bold text-slate-800">No menu items available</p>
                        <p className="text-xs text-slate-500 mt-1">
                            Try clearing your search or category filter to view all dishes.
                        </p>
                    </div>
                )}
            </section>

            {/* Floating Bottom Cart CTA */}
            {cartItemsCount > 0 && (!branchFeatures || branchFeatures.cartEnabled) && (
                <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md">
                    <Link
                        to={`/cart/${restaurantId}`}
                        className="flex items-center justify-between px-5 py-3.5 rounded-2xl bg-slate-950 hover:bg-orange-600 text-white shadow-2xl border border-slate-800 transition-colors"
                    >
                        <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center">
                                {cartItemsCount}
                            </span>
                            <span className="text-sm font-bold">
                                {cartItemsCount} {cartItemsCount === 1 ? 'item' : 'items'} in your cart
                            </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-300">
                            Checkout
                            <ArrowForwardIcon sx={{ fontSize: 15 }} />
                        </span>
                    </Link>
                </div>
            )}
        </div>
    );
};

export default RestaurantDetails;
