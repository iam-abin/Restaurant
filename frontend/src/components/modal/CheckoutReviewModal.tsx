import React, { useState } from 'react';
import { Link } from 'react-router';
import { CircularProgress, Dialog, Fade, IconButton } from '@mui/material';
import { TransitionProps } from '@mui/material/transitions';
import CloseIcon from '@mui/icons-material/Close';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';

import { useAppSelector } from '../../redux/hooks';
import { checkoutOrderApi } from '../../api/apiMethods/order';
import { IAddress, ICart, ICheckoutResponse } from '../../types';
import { hotToastMessage } from '../../utils';

const Transition = React.forwardRef(function Transition(
    props: TransitionProps & { children: React.ReactElement },
    ref: React.Ref<unknown>,
) {
    return <Fade ref={ref} {...props} />;
});

interface ICheckoutReviewModalProps {
    isOpen: boolean;
    handleClose: () => void;
}

const CheckoutReviewModal: React.FC<ICheckoutReviewModalProps> = ({ isOpen, handleClose }) => {
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const { authData } = useAppSelector((store) => store.authReducer);
    const { myProfile } = useAppSelector((store) => store.profileReducer);
    const { cartData } = useAppSelector((store) => store.cartReducer);

    const savedAddress = typeof myProfile?.addressId === 'object' ? (myProfile.addressId as IAddress) : null;
    const hasCompleteAddress = Boolean(
        savedAddress?.address?.trim() && savedAddress?.city?.trim() && savedAddress?.country?.trim(),
    );

    const paymentCheckoutHandler = async (): Promise<void> => {
        if (!cartData || cartData.length === 0 || isLoading || !hasCompleteAddress) return;

        const cartItem: ICart = cartData[0];
        const restaurantId: string = cartItem.restaurantId;
        setIsLoading(true);

        try {
            const response = await checkoutOrderApi({ restaurantId });
            const paymentUrl = (response.data as ICheckoutResponse)?.stripePaymentUrl;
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
        { label: 'Recipient', value: authData?.name || 'Not set' },
        { label: 'Email', value: authData?.email || 'Not set' },
        { label: 'Phone', value: authData?.phone ? String(authData.phone) : 'Not set' },
        { label: 'Street Address', value: savedAddress?.address || 'Not set' },
        {
            label: 'City & Country',
            value: [savedAddress?.city, savedAddress?.country].filter(Boolean).join(', ') || 'Not set',
        },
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
                    border: '1px solid #e2e8f0',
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
                            <LocalShippingOutlinedIcon fontSize="small" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-slate-900">
                                Confirm Delivery Details
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Verify your contact and delivery info before continuing to payment.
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

                {!hasCompleteAddress && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
                        Please complete your delivery address in Profile before proceeding to payment.
                    </div>
                )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-end gap-2.5">
                <Link
                    to="/profile"
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 text-center transition-colors"
                >
                    {hasCompleteAddress ? 'Update Details' : 'Add Delivery Address'}
                </Link>
                <button
                    type="button"
                    onClick={paymentCheckoutHandler}
                    disabled={isLoading || !hasCompleteAddress}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-orange-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                    {isLoading ? (
                        <>
                            <CircularProgress size={14} color="inherit" />
                            Redirecting...
                        </>
                    ) : (
                        <>
                            Continue to Payment
                            <ArrowForwardIcon sx={{ fontSize: 15 }} />
                        </>
                    )}
                </button>
            </div>
        </Dialog>
    );
};

export default CheckoutReviewModal;
