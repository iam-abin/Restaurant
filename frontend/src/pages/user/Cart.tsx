import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import AddIcon from '@mui/icons-material/Add';
import RemoveIcon from '@mui/icons-material/Remove';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';

import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import {
    changeCartItemQuantity,
    fetchCartItems,
    removeCartItem,
    removeCartItems,
} from '../../redux/thunk/cartThunk';
import { getPublicBranchFeaturesApi } from '../../api/apiMethods/featureSettings';
import { IAddress, IBranchFeatureSettings, ICart, IUser, UserRole } from '../../types';
import CheckoutReviewModal from '../../components/modal/CheckoutReviewModal';
import PaginationButtons from '../../components/pagination/PaginationButtons';
import ApiErrorState from '../../components/common/ApiErrorState';
import { CartSkeleton } from '../../components/shimmer';
import { useConfirmationContext } from '../../context/confirmationContext';
import { checkRole } from '../../utils';
import { DEFAULT_LIMIT_VALUE } from '../../constants';

const Cart: React.FC = () => {
    const [isModalOpen, setModalOpen] = useState(false);
    const { cartData, cartSummary, status, error } = useAppSelector((store) => store.cartReducer);
    const { myProfile } = useAppSelector((store) => store.profileReducer);
    const authData: IUser | null = useAppSelector((state) => state.authReducer.authData);
    const dispatch = useAppDispatch();
    const { restaurantId } = useParams();
    const { showConfirmation } = useConfirmationContext();

    const [numberOfPages, setNumberOfPages] = useState<number>(1);
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [branchFeatures, setBranchFeatures] = useState<IBranchFeatureSettings | null>(null);

    const fetchAllCartItems = async (pageToFetch: number): Promise<void> => {
        if (checkRole(UserRole.USER, authData?.role) && restaurantId) {
            await dispatch(
                fetchCartItems({
                    restaurantId,
                    setTotalNumberOfPages: setNumberOfPages,
                    currentPage: pageToFetch,
                    limit: DEFAULT_LIMIT_VALUE,
                }),
            );
        }
    };

    useEffect(() => {
        fetchAllCartItems(currentPage);
    }, [currentPage, restaurantId]);

    useEffect(() => {
        if (!restaurantId) return;
        let mounted = true;
        void getPublicBranchFeaturesApi(restaurantId)
            .then((res) => {
                if (mounted && res.data) {
                    setBranchFeatures(res.data.effectiveFeatures);
                }
            })
            .catch(() => undefined);
        return () => {
            mounted = false;
        };
    }, [restaurantId]);

    const handlePageChange = (_event: React.ChangeEvent<unknown>, page: number): void => {
        setCurrentPage(page);
    };

    const handleClearCart = (): void => {
        showConfirmation({
            title: 'Clear your basket?',
            description: 'All dishes currently in your cart will be removed.',
            onAgree: () => {
                dispatch(removeCartItems());
            },
            closeText: 'Keep Items',
            okayText: 'Yes, Clear All',
            tone: 'danger',
        });
    };

    const handleRemoveItem = (cartItemId: string, itemName: string): void => {
        showConfirmation({
            title: `Remove "${itemName}"?`,
            description: 'This dish will be removed from your order basket.',
            onAgree: async () => {
                const isLastItemOnPage = cartData.length === 1 && currentPage > 1;
                await dispatch(removeCartItem(cartItemId));
                if (isLastItemOnPage) {
                    setCurrentPage((prev) => Math.max(1, prev - 1));
                } else {
                    await fetchAllCartItems(currentPage);
                }
            },
            closeText: 'Keep',
            okayText: 'Remove',
            tone: 'danger',
        });
    };

    const handleQuantityChange = async (cartItem: ICart, delta: number): Promise<void> => {
        const nextQuantity = cartItem.quantity + delta;
        if (nextQuantity < 1) return;
        await dispatch(changeCartItemQuantity({ cartItemId: cartItem._id, quantity: nextQuantity }));
        await fetchAllCartItems(currentPage);
    };

    const pageTotals = cartData.reduce(
        (acc, item) => {
            if (!item.itemId) return acc;
            const mrp = item.itemId.price || 0;
            const effective = item.itemId.salePrice ?? mrp;
            acc.mrpTotal += mrp * item.quantity;
            acc.payableTotal += effective * item.quantity;
            acc.totalQuantity += item.quantity;
            return acc;
        },
        { mrpTotal: 0, payableTotal: 0, totalQuantity: 0 },
    );
    const totals = cartSummary ?? pageTotals;
    const totalSavings = Math.max(totals.mrpTotal - totals.payableTotal, 0);
    const isCheckoutDisabled = branchFeatures
        ? !branchFeatures.checkoutEnabled ||
          (!branchFeatures.paymentMethods.stripe && !branchFeatures.paymentMethods.cod)
        : false;
    const isStripeOnlyMinBlocked =
        totals.payableTotal < 0.5 && Boolean(branchFeatures ? !branchFeatures.paymentMethods.cod : true);

    const savedAddress = typeof myProfile?.addressId === 'object' ? (myProfile.addressId as IAddress) : null;
    const formattedAddress = [savedAddress?.address, savedAddress?.city, savedAddress?.country]
        .filter(Boolean)
        .join(', ');

    if (status === 'loading' && cartData.length === 0) {
        return <CartSkeleton />;
    }

    if (status === 'failed' && cartData.length === 0) {
        return (
            <div className="py-12">
                <ApiErrorState
                    message={error || 'Unable to load your cart right now.'}
                    onRetry={() => fetchAllCartItems(currentPage)}
                />
            </div>
        );
    }

    if (cartData.length === 0) {
        return (
            <div className="py-16 flex justify-center">
                <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-10 text-center space-y-5">
                    <div className="w-16 h-16 rounded-2xl bg-amber-50 text-orange-600 border border-amber-200 flex items-center justify-center mx-auto">
                        <ShoppingBagOutlinedIcon sx={{ fontSize: 32 }} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-slate-900">Your basket is empty</h1>
                        <p className="text-sm text-slate-500 mt-1.5">
                            Explore fresh burgers, artisan pizzas, and desserts ready to be prepared for you.
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
                        {restaurantId && (
                            <Link
                                to={`/user/restaurant/${restaurantId}`}
                                className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-slate-900 hover:bg-orange-600 text-white text-xs font-bold transition-colors"
                            >
                                Back to Menu
                                <ArrowForwardIcon sx={{ fontSize: 15 }} />
                            </Link>
                        )}
                        <Link
                            to="/"
                            className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                        >
                            Browse All Dishes
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="py-8 lg:py-10 space-y-7">
            {/* Header */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-orange-600">
                        Checkout Basket
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
                        Review Your Order
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">
                        {totals.totalQuantity} {totals.totalQuantity === 1 ? 'item' : 'items'} ready for
                        instant kitchen preparation.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    {restaurantId && (
                        <Link
                            to={`/user/restaurant/${restaurantId}`}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 transition-colors"
                        >
                            <AddCircleOutlineIcon sx={{ fontSize: 16 }} />
                            Add More Dishes
                        </Link>
                    )}
                    <button
                        type="button"
                        onClick={handleClearCart}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                    >
                        Clear Basket
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                {/* Left Column: Cart Items */}
                <div className="lg:col-span-8 space-y-3.5">
                    {cartData.map((row) => {
                        if (!row.itemId) {
                            return (
                                <article
                                    key={row._id}
                                    className="bg-white rounded-2xl border border-rose-200 shadow-sm p-4 sm:p-5 flex items-center justify-between gap-4"
                                >
                                    <span className="text-sm font-semibold text-rose-700">
                                        This menu item is no longer available. Remove it to proceed with
                                        checkout.
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => handleRemoveItem(row._id, 'Unavailable Item')}
                                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200"
                                    >
                                        Remove
                                    </button>
                                </article>
                            );
                        }
                        const mrp = row.itemId.price || 0;
                        const effectivePrice = row.itemId.salePrice ?? mrp;
                        const hasDiscount = mrp > effectivePrice;
                        const lineTotal = effectivePrice * row.quantity;
                        const lineSavings = hasDiscount ? (mrp - effectivePrice) * row.quantity : 0;

                        return (
                            <article
                                key={row._id}
                                className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 transition-colors"
                            >
                                <div className="flex items-center gap-4 min-w-0">
                                    <img
                                        src={row.itemId.imageUrl}
                                        alt={row.itemId.name}
                                        className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover bg-slate-100 shrink-0"
                                    />

                                    <div className="min-w-0 space-y-1">
                                        <h2 className="text-base font-extrabold text-slate-900 truncate">
                                            {row.itemId.name}
                                        </h2>
                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                            <span className="font-bold text-slate-800">
                                                &#8377;{effectivePrice.toLocaleString('en-IN')} each
                                            </span>
                                            {hasDiscount && (
                                                <span className="text-slate-400 line-through">
                                                    &#8377;{mrp.toLocaleString('en-IN')}
                                                </span>
                                            )}
                                            {lineSavings > 0 && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    Save &#8377;{lineSavings.toLocaleString('en-IN')}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                                    {/* Quantity Stepper */}
                                    <div className="inline-flex items-center rounded-xl border border-slate-300 bg-slate-50 overflow-hidden">
                                        <button
                                            type="button"
                                            disabled={row.quantity <= 1}
                                            onClick={() => handleQuantityChange(row, -1)}
                                            aria-label="Decrease quantity"
                                            className="p-2 text-slate-700 hover:bg-white disabled:opacity-35 transition-colors"
                                        >
                                            <RemoveIcon sx={{ fontSize: 16 }} />
                                        </button>
                                        <span className="px-3 text-sm font-bold text-slate-900 tabular-nums">
                                            {row.quantity}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleQuantityChange(row, 1)}
                                            aria-label="Increase quantity"
                                            className="p-2 text-slate-700 hover:bg-white transition-colors"
                                        >
                                            <AddIcon sx={{ fontSize: 16 }} />
                                        </button>
                                    </div>

                                    {/* Line Total + Remove */}
                                    <div className="flex items-center gap-3">
                                        <span className="text-base font-black text-slate-900 min-w-[72px] text-right tabular-nums">
                                            &#8377;{lineTotal.toLocaleString('en-IN')}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveItem(row._id, row.itemId.name)}
                                            aria-label={`Remove ${row.itemId.name}`}
                                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                        >
                                            <DeleteOutlineOutlinedIcon fontSize="small" />
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })}

                    {numberOfPages > 1 && (
                        <div className="flex justify-center pt-4">
                            <PaginationButtons
                                handlePageChange={handlePageChange}
                                numberOfPages={numberOfPages}
                                currentPage={currentPage}
                            />
                        </div>
                    )}
                </div>

                {/* Right Column: Sticky Order Summary */}
                <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
                    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="bg-slate-950 text-white px-6 py-4 flex items-center justify-between">
                            <span className="text-sm font-bold">Order Summary</span>
                            <span className="text-xs text-amber-300 font-semibold">
                                {totals.totalQuantity} {totals.totalQuantity === 1 ? 'item' : 'items'}
                            </span>
                        </div>

                        <div className="p-6 space-y-5">
                            {totalSavings > 0 && (
                                <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                                    <LocalOfferOutlinedIcon sx={{ fontSize: 16 }} />
                                    <span>
                                        You save &#8377;{totalSavings.toLocaleString('en-IN')} on this order!
                                    </span>
                                </div>
                            )}

                            <div className="space-y-2.5 text-sm">
                                <div className="flex justify-between text-slate-600">
                                    <span>Items Total (MRP)</span>
                                    <span className="font-semibold text-slate-800 tabular-nums">
                                        &#8377;{totals.mrpTotal.toLocaleString('en-IN')}
                                    </span>
                                </div>
                                {totalSavings > 0 && (
                                    <div className="flex justify-between text-emerald-700">
                                        <span>Instant Discount</span>
                                        <span className="font-semibold tabular-nums">
                                            - &#8377;{totalSavings.toLocaleString('en-IN')}
                                        </span>
                                    </div>
                                )}
                                <div className="flex justify-between text-slate-600">
                                    <span>Packaging &amp; Handling</span>
                                    <span className="font-bold text-emerald-700">FREE</span>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-slate-200 flex items-baseline justify-between">
                                <span className="text-sm font-bold text-slate-900">To Pay</span>
                                <span className="text-2xl font-black text-slate-900 tabular-nums">
                                    &#8377;{totals.payableTotal.toLocaleString('en-IN')}
                                </span>
                            </div>

                            {/* Delivery Snapshot */}
                            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                                        <LocationOnOutlinedIcon sx={{ fontSize: 14 }} />
                                        Delivery Address
                                    </span>
                                    <Link
                                        to="/profile"
                                        className="font-semibold text-orange-600 hover:underline"
                                    >
                                        Edit
                                    </Link>
                                </div>
                                <p className="text-slate-600 leading-relaxed">
                                    {formattedAddress || 'No saved address yet — add it before payment.'}
                                </p>
                            </div>

                            {isCheckoutDisabled && (
                                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                                    {branchFeatures && !branchFeatures.checkoutEnabled
                                        ? 'Checkout is currently paused for this branch.'
                                        : 'No payment methods are currently enabled for this branch.'}
                                </div>
                            )}

                            {isStripeOnlyMinBlocked && (
                                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
                                    Minimum order total for online payment is &#8377;0.50.
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={() => setModalOpen(true)}
                                disabled={isCheckoutDisabled || isStripeOnlyMinBlocked}
                                className="w-full py-3.5 px-5 rounded-2xl bg-slate-900 hover:bg-orange-600 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-lg transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                            >
                                <span>Proceed to Checkout</span>
                                <ArrowForwardIcon sx={{ fontSize: 17 }} />
                            </button>

                            <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                                <VerifiedUserOutlinedIcon sx={{ fontSize: 14 }} />
                                {branchFeatures?.paymentMethods.cod
                                    ? 'Online (Stripe) or Cash on Delivery'
                                    : 'Encrypted payment powered by Stripe'}
                            </p>
                        </div>
                    </div>
                </aside>
            </div>

            {isModalOpen && (
                <CheckoutReviewModal
                    isOpen={isModalOpen}
                    handleClose={() => setModalOpen(false)}
                    effectiveFeatures={branchFeatures}
                />
            )}
        </div>
    );
};

export default Cart;
