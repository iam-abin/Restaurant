import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CircularProgress } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import CheckmarkSvg from '../../assets/payment/paymentTick.gif';
import CustomButton from '../../components/Button/CustomButton';
import { verifyPaymentSessionApi } from '../../api/apiMethods/order';
import { useAppDispatch } from '../../redux/hooks';
import { clearCart } from '../../redux/slice/cartSlice';
import { IVerifyPaymentResponse } from '../../types';

type VerificationPhase = 'verifying' | 'paid' | 'cod_confirmed' | 'unpaid' | 'error' | 'missing_session';
const MAX_AUTO_VERIFY_RETRIES = 2;
const AUTO_VERIFY_RETRY_DELAY_MS = 2000;

const PaymentSuccess: React.FC = () => {
    const [searchParams] = useSearchParams();
    const sessionId = searchParams.get('session_id')?.trim() || '';
    const paymentMethod = searchParams.get('paymentMethod')?.trim() || '';
    const orderType = searchParams.get('orderType')?.trim() || 'take_home';
    const orderTypeLabel = orderType === 'dine_in' ? 'Dine-In' : 'Take-Home';
    const codOrderId = searchParams.get('orderId')?.trim() || '';
    const isCodOrder = paymentMethod === 'cod' && Boolean(codOrderId);
    const dispatch = useAppDispatch();

    const [phase, setPhase] = useState<VerificationPhase>(
        isCodOrder ? 'cod_confirmed' : sessionId ? 'verifying' : 'missing_session',
    );
    const [verification, setVerification] = useState<IVerifyPaymentResponse | null>(null);
    const [errorMessage, setErrorMessage] = useState<string>('');
    const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const runVerification = useCallback(
        async (attempt: number = 0): Promise<void> => {
            if (isCodOrder) {
                dispatch(clearCart());
                setPhase('cod_confirmed');
                return;
            }
            if (!sessionId) {
                setPhase('missing_session');
                return;
            }

            if (retryTimerRef.current) {
                clearTimeout(retryTimerRef.current);
                retryTimerRef.current = null;
            }

            setPhase('verifying');
            setErrorMessage('');
            try {
                const response = await verifyPaymentSessionApi(sessionId);
                const data = response.data as IVerifyPaymentResponse;
                setVerification(data);
                if (data.verified) {
                    dispatch(clearCart());
                    setPhase('paid');
                } else if (
                    (data.paymentStatus === 'pending' || data.paymentStatus === 'unpaid') &&
                    attempt < MAX_AUTO_VERIFY_RETRIES
                ) {
                    retryTimerRef.current = setTimeout(() => {
                        void runVerification(attempt + 1);
                    }, AUTO_VERIFY_RETRY_DELAY_MS);
                } else {
                    setPhase('unpaid');
                }
            } catch (error: unknown) {
                setErrorMessage(
                    (error as Error).message || 'Could not verify your payment status right now.',
                );
                setPhase('error');
            }
        },
        [dispatch, sessionId, isCodOrder],
    );

    useEffect(() => {
        void runVerification(0);
        return () => {
            if (retryTimerRef.current) {
                clearTimeout(retryTimerRef.current);
            }
        };
    }, [runVerification]);

    return (
        <div className="min-h-[75vh] flex justify-center items-center px-4 py-10">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 w-full max-w-lg shadow-xl rounded-3xl text-center space-y-5">
                {phase === 'verifying' && (
                    <>
                        <div className="py-4 flex justify-center">
                            <CircularProgress size={44} />
                        </div>
                        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                            Confirming Your Payment...
                        </h1>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                            Please wait a moment while we verify your transaction with Stripe.
                        </p>
                    </>
                )}

                {phase === 'cod_confirmed' && (
                    <>
                        <img src={CheckmarkSvg} alt="Order confirmed" className="w-20 h-20 mx-auto" />
                        <div className="space-y-2">
                            <h1 className="text-2xl font-black text-slate-900 dark:text-white">
                                Order Confirmed (Cash Payment)
                            </h1>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                                Your {orderTypeLabel} order has been sent to the kitchen. Please pay cash at
                                the counter.
                            </p>
                        </div>

                        {codOrderId && (
                            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 text-xs flex justify-between">
                                <span className="text-slate-500 dark:text-slate-400">Order Reference</span>
                                <span className="font-bold text-slate-900 dark:text-white font-mono">
                                    #{codOrderId.slice(-8).toUpperCase()}
                                </span>
                            </div>
                        )}

                        <div className="flex flex-wrap justify-center gap-3 pt-2">
                            <Link to="/orders">
                                <CustomButton>VIEW MY ORDERS</CustomButton>
                            </Link>
                            <Link
                                to="/"
                                className="inline-flex items-center px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                                GO TO HOME
                            </Link>
                        </div>
                    </>
                )}

                {phase === 'paid' && (
                    <>
                        <img src={CheckmarkSvg} alt="Payment confirmed" className="w-20 h-20 mx-auto" />
                        <div className="space-y-2">
                            <h1 className="text-2xl font-black text-slate-900 dark:text-white">
                                Payment Confirmed!
                            </h1>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                                Thank you for completing your secure online payment. Your order is now with
                                the kitchen.
                            </p>
                        </div>

                        {verification && (
                            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-4 text-xs space-y-1.5">
                                <div className="flex justify-between">
                                    <span className="text-slate-500 dark:text-slate-400">
                                        Order Reference
                                    </span>
                                    <span className="font-bold text-slate-900 dark:text-white font-mono">
                                        #{verification.orderId.slice(-8).toUpperCase()}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500 dark:text-slate-400">Amount Paid</span>
                                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                        &#8377;{verification.totalAmount.toLocaleString('en-IN')}
                                    </span>
                                </div>
                            </div>
                        )}

                        <div className="flex flex-wrap justify-center gap-3 pt-2">
                            <Link to="/orders">
                                <CustomButton>VIEW MY ORDERS</CustomButton>
                            </Link>
                            <Link
                                to="/"
                                className="inline-flex items-center px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                            >
                                GO TO HOME
                            </Link>
                        </div>
                    </>
                )}

                {phase === 'unpaid' && (
                    <>
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center">
                            <ErrorOutlineIcon fontSize="large" />
                        </div>
                        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                            Payment Not Completed
                        </h1>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                            Current payment status:{' '}
                            <strong>{verification?.paymentStatus || 'pending'}</strong>. If money was debited,
                            click retry below or check My Orders shortly.
                        </p>
                        <div className="flex flex-wrap justify-center gap-3 pt-2">
                            <CustomButton onClick={() => void runVerification()}>
                                RETRY VERIFICATION
                            </CustomButton>
                            <Link
                                to="/orders"
                                className="inline-flex items-center px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                            >
                                CHECK ORDERS
                            </Link>
                        </div>
                    </>
                )}

                {phase === 'error' && (
                    <>
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center">
                            <ErrorOutlineIcon fontSize="large" />
                        </div>
                        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                            Unable to Verify Payment
                        </h1>
                        <p className="text-sm text-slate-600 dark:text-slate-400">{errorMessage}</p>
                        <div className="flex flex-wrap justify-center gap-3 pt-2">
                            <CustomButton onClick={() => void runVerification()}>RETRY</CustomButton>
                            <Link
                                to="/orders"
                                className="inline-flex items-center px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                            >
                                VIEW ORDERS
                            </Link>
                        </div>
                    </>
                )}

                {phase === 'missing_session' && (
                    <>
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
                            <ErrorOutlineIcon fontSize="large" />
                        </div>
                        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                            No Checkout Session Found
                        </h1>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                            Check your order history to view the status of your recent orders.
                        </p>
                        <div className="flex flex-wrap justify-center gap-3 pt-2">
                            <Link to="/orders">
                                <CustomButton>GO TO MY ORDERS</CustomButton>
                            </Link>
                            <Link
                                to="/"
                                className="inline-flex items-center px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                            >
                                GO TO HOME
                            </Link>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default PaymentSuccess;
