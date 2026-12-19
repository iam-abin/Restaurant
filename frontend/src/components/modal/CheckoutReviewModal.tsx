import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { CircularProgress, Dialog, Fade, IconButton } from '@mui/material';
import { TransitionProps } from '@mui/material/transitions';
import CloseIcon from '@mui/icons-material/Close';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CreditCardOutlinedIcon from '@mui/icons-material/CreditCardOutlined';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import RestaurantOutlinedIcon from '@mui/icons-material/RestaurantOutlined';
import ShoppingBagOutlinedIcon from '@mui/icons-material/ShoppingBagOutlined';

import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { checkoutOrderApi } from '../../api/apiMethods/order';
import { getPublicBranchFeaturesApi } from '../../api/apiMethods/featureSettings';
import { clearCart } from '../../redux/slice/cartSlice';
import { IBranchFeatureSettings, ICart, ICheckoutResponse, OrderType, PaymentMethodType } from '../../types';
import { generateIdempotencyKey, hotToastMessage } from '../../utils';

const Transition = React.forwardRef(function Transition(
    props: TransitionProps & { children: React.ReactElement },
    ref: React.Ref<unknown>,
) {
    return <Fade ref={ref} {...props} />;
});

interface ICheckoutReviewModalProps {
    isOpen: boolean;
    handleClose: () => void;
    effectiveFeatures?: IBranchFeatureSettings | null;
}

const CheckoutReviewModal: React.FC<ICheckoutReviewModalProps> = ({
    isOpen,
    handleClose,
    effectiveFeatures: passedFeatures,
}) => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [features, setFeatures] = useState<IBranchFeatureSettings | null>(passedFeatures ?? null);
    const [orderType, setOrderType] = useState<OrderType>('take_home');
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('stripe');
    const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());

    const { authData } = useAppSelector((store) => store.authReducer);
    const { cartData } = useAppSelector((store) => store.cartReducer);

    const restaurantId = cartData?.[0]?.restaurantId;

    useEffect(() => {
        idempotencyKeyRef.current = generateIdempotencyKey();
    }, [isOpen, restaurantId, orderType, paymentMethod, cartData]);

    useEffect(() => {
        if (passedFeatures) {
            setFeatures(passedFeatures);
            return;
        }
        if (!isOpen || !restaurantId) return;
        let mounted = true;
        void getPublicBranchFeaturesApi(restaurantId)
            .then((res) => {
                if (mounted && res.data) {
                    setFeatures(res.data.effectiveFeatures);
                }
            })
            .catch(() => undefined);
        return () => {
            mounted = false;
        };
    }, [isOpen, restaurantId, passedFeatures]);

    const stripeEnabled = features ? features.paymentMethods.stripe : true;
    const codEnabled = features ? features.paymentMethods.cod : true;
    const checkoutEnabled = features ? features.checkoutEnabled : true;
    const hasAnyPaymentMethod = stripeEnabled || codEnabled;

    useEffect(() => {
        if (paymentMethod === 'stripe' && !stripeEnabled && codEnabled) {
            setPaymentMethod('cod');
        } else if (paymentMethod === 'cod' && !codEnabled && stripeEnabled) {
            setPaymentMethod('stripe');
        }
    }, [stripeEnabled, codEnabled, paymentMethod]);

    const canSubmitCheckout =
        Boolean(cartData?.length) &&
        !isLoading &&
        checkoutEnabled &&
        hasAnyPaymentMethod &&
        ((paymentMethod === 'stripe' && stripeEnabled) || (paymentMethod === 'cod' && codEnabled));

    const paymentCheckoutHandler = async (): Promise<void> => {
        if (!canSubmitCheckout || !cartData?.length) return;

        const cartItem: ICart = cartData[0];
        setIsLoading(true);

        try {
            const response = await checkoutOrderApi(
                {
                    restaurantId: cartItem.restaurantId,
                    orderType,
                    paymentMethod,
                },
                idempotencyKeyRef.current,
            );
            const payload = response.data as ICheckoutResponse;

            if (paymentMethod === 'cod' || payload?.paymentMethod === 'cod') {
                dispatch(clearCart());
                handleClose();
                navigate(
                    `/order/success?paymentMethod=cod&orderType=${payload?.orderType || orderType}&orderId=${payload?.orderId || ''}`,
                );
                return;
            }

            const paymentUrl = payload?.stripePaymentUrl;
            if (!paymentUrl || !/^https?:\/\//i.test(paymentUrl)) {
                throw new Error('Invalid checkout payment URL returned from server');
            }
            window.location.assign(paymentUrl);
        } catch (error: unknown) {
            hotToastMessage((error as Error).message, 'error');
            setIsLoading(false);
        }
    };

    const details = [
        { label: 'Customer', value: authData?.name || 'Not set' },
        { label: 'Email', value: authData?.email || 'Not set' },
        { label: 'Phone', value: authData?.phone ? String(authData.phone) : 'Not set' },
    ];

    return (
        <Dialog
            open={isOpen}
            TransitionComponent={Transition}
            transitionDuration={160}
            onClose={() => !isLoading && handleClose()}
            slotProps={{
                backdrop: {
                    sx: {
                        backgroundColor: 'rgba(15, 23, 42, 0.5)',
                        backdropFilter: 'blur(3px)',
                    },
                },
            }}
            PaperProps={{
                sx: {
                    width: '100%',
                    maxWidth: '480px',
                    borderRadius: '20px',
                    border: '1px solid',
                    borderColor: 'divider',
                    boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.25)',
                    overflow: 'hidden',
                    m: 2,
                },
            }}
        >
            <div className="p-6 space-y-5">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-50 text-orange-600 border border-amber-200 flex items-center justify-center shrink-0">
                            <ShoppingBagOutlinedIcon fontSize="small" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-slate-900">
                                Confirm Order &amp; Payment
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Choose Take-Home or Dine-In and select Online or Cash payment.
                            </p>
                        </div>
                    </div>
                    <IconButton size="small" onClick={handleClose} disabled={isLoading} aria-label="Close">
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-200 divide-y divide-slate-200/70">
                    {details.map((row) => (
                        <div
                            key={row.label}
                            className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs"
                        >
                            <span className="font-medium text-slate-500 shrink-0">{row.label}</span>
                            <span className="font-semibold text-slate-900 text-right truncate">
                                {row.value}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Order Option Selector: Take-Home or Dine-In */}
                <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Order Option</p>
                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => setOrderType('take_home')}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 ${
                                orderType === 'take_home'
                                    ? 'border-orange-500 bg-orange-50 text-slate-900 ring-2 ring-orange-500/20'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                            }`}
                        >
                            <ShoppingBagOutlinedIcon fontSize="small" className="text-orange-600" />
                            <p className="text-xs font-bold text-slate-900 mt-1.5">Take-Home</p>
                            <p className="text-[11px] text-slate-500">Pack &amp; pick up</p>
                        </button>

                        <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => setOrderType('dine_in')}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 ${
                                orderType === 'dine_in'
                                    ? 'border-orange-500 bg-orange-50 text-slate-900 ring-2 ring-orange-500/20'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                            }`}
                        >
                            <RestaurantOutlinedIcon fontSize="small" className="text-orange-600" />
                            <p className="text-xs font-bold text-slate-900 mt-1.5">Dine-In</p>
                            <p className="text-[11px] text-slate-500">Eat at branch</p>
                        </button>
                    </div>
                </div>

                {/* Payment Mode Selector: Online (Stripe) or Cash */}
                <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Payment Mode</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            disabled={!stripeEnabled || isLoading}
                            onClick={() => setPaymentMethod('stripe')}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                paymentMethod === 'stripe' && stripeEnabled
                                    ? 'border-orange-500 bg-orange-50 text-slate-900 ring-2 ring-orange-500/20'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <CreditCardOutlinedIcon fontSize="small" className="text-orange-600" />
                                {!stripeEnabled && (
                                    <span className="text-[10px] font-bold text-rose-600">Disabled</span>
                                )}
                            </div>
                            <p className="text-xs font-bold text-slate-900 mt-1.5">Online (Stripe)</p>
                            <p className="text-[11px] text-slate-500">Card / Digital Wallet</p>
                        </button>

                        <button
                            type="button"
                            disabled={!codEnabled || isLoading}
                            onClick={() => setPaymentMethod('cod')}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                                paymentMethod === 'cod' && codEnabled
                                    ? 'border-orange-500 bg-orange-50 text-slate-900 ring-2 ring-orange-500/20'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <PaymentsOutlinedIcon fontSize="small" className="text-emerald-600" />
                                {!codEnabled && (
                                    <span className="text-[10px] font-bold text-rose-600">Disabled</span>
                                )}
                            </div>
                            <p className="text-xs font-bold text-slate-900 mt-1.5">Cash</p>
                            <p className="text-[11px] text-slate-500">Pay at counter</p>
                        </button>
                    </div>
                </div>

                {(!checkoutEnabled || !hasAnyPaymentMethod) && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                        {!checkoutEnabled
                            ? 'Checkout is currently disabled for this branch.'
                            : 'No payment methods are currently available for this branch.'}
                    </div>
                )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-end gap-2.5">
                <Link
                    to="/profile"
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 text-center transition-colors"
                >
                    Update Profile
                </Link>
                <button
                    type="button"
                    onClick={paymentCheckoutHandler}
                    disabled={!canSubmitCheckout}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-orange-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                    {isLoading ? (
                        <>
                            <CircularProgress size={14} color="inherit" />
                            {paymentMethod === 'cod' ? 'Placing Order...' : 'Redirecting...'}
                        </>
                    ) : (
                        <>
                            {paymentMethod === 'cod' ? 'Place Cash Order' : 'Continue to Stripe'}
                            <ArrowForwardIcon sx={{ fontSize: 15 }} />
                        </>
                    )}
                </button>
            </div>
        </Dialog>
    );
};

export default CheckoutReviewModal;
