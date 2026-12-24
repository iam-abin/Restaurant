import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { Link, NavigateFunction, useNavigate, useParams } from 'react-router';
import { Input, Typography } from '@mui/material';
import LockIcon from '@mui/icons-material/Lock';

import { hotToastMessage } from '../../utils';
import { resetPasswordSchema, validateWithSchema } from '../../schema';
import { resetPasswordApi, verifyResetTokenApi } from '../../api/apiMethods';
import { IResponse, IResetPassword, IVerifyResetTokenResponse } from '../../types';
import LoaderCircle from '../../components/Loader/LoaderCircle';
import CustomButton from '../../components/Button/CustomButton';
import { clearOtpTokenTimer } from '../../redux/slice/otpTokenSlice';
import { useAppDispatch } from '../../redux/hooks';

type UniqueId = {
    uniqueId: string | undefined;
};
const ResetPassword: React.FC = () => {
    const navigate: NavigateFunction = useNavigate();
    const { uniqueId }: Readonly<Partial<UniqueId>> = useParams();
    const dispatch = useAppDispatch();

    const [password, setPassword] = useState<IResetPassword>({
        password: '',
        confirmPassword: '',
    });
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isVerifyingToken, setIsVerifyingToken] = useState<boolean>(true);
    const [verifiedEmail, setVerifiedEmail] = useState<string | null>(null);
    const [errors, setErrors] = useState<Partial<IResetPassword>>({});

    useEffect(() => {
        if (!uniqueId) {
            setIsVerifyingToken(false);
            return;
        }
        (async () => {
            try {
                const response: IResponse = await verifyResetTokenApi({
                    resetToken: uniqueId,
                });

                const data = response.data as Partial<IVerifyResetTokenResponse> | undefined;
                if (data?.email) {
                    setVerifiedEmail(data.email);
                }
            } catch (error: unknown) {
                hotToastMessage((error as Error).message, 'error');
            } finally {
                setIsVerifyingToken(false);
            }
        })();
    }, [uniqueId]);

    // Handle input changes
    const changeEventHandler = (e: ChangeEvent<HTMLInputElement>): void => {
        const { name, value } = e.target;

        const nextValues = { ...password, [name]: value };
        setPassword(nextValues);

        const validation = validateWithSchema(resetPasswordSchema, nextValues);
        setErrors(validation.success ? {} : (validation.errors as Partial<IResetPassword>));
    };

    const handleSubmitPassword = async (e: FormEvent): Promise<void> => {
        e.preventDefault();

        if (!uniqueId || !verifiedEmail) {
            hotToastMessage('invalid token', 'error');
            return;
        }
        const validation = validateWithSchema(resetPasswordSchema, password);
        if (!validation.success) {
            setErrors(validation.errors as Partial<IResetPassword>);
            return;
        }
        setIsLoading(true);

        try {
            const response: IResponse = await resetPasswordApi({
                resetToken: uniqueId,
                password: validation.data.password,
            });

            hotToastMessage(response.message, 'success');

            navigate('/auth');
        } catch (error: unknown) {
            hotToastMessage((error as Error).message, 'error');
        } finally {
            dispatch(clearOtpTokenTimer());
            setIsLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen w-full">
            {/* Reset password form */}
            {isVerifyingToken ? (
                <div className="flex items-center gap-3 text-slate-600">
                    <LoaderCircle />
                    <span>Verifying reset link...</span>
                </div>
            ) : verifiedEmail ? (
                <form noValidate onSubmit={handleSubmitPassword} className="flex flex-col md:w-2/6">
                    <div className="text-center">
                        <h1 className="font-extrabold text-2xl mb-2">Reset Password</h1>
                        <p className="text-sm text-gray-600">Enter your new password to reset the old one</p>
                    </div>
                    <div className="items-center relative">
                        <LockIcon className="ml-2 mr-2 absolute inset-y-7 pointer-events-none" />
                        <Input
                            className="w-full p-1 pl-8 border border-black mt-5"
                            type="password"
                            name="password"
                            value={password.password}
                            onChange={changeEventHandler}
                            placeholder="Enter your password"
                            autoComplete="new-password"
                        />
                        {errors.password && (
                            <Typography className="text-sm text-red-500">{errors.password}</Typography>
                        )}
                    </div>
                    <div className="items-center relative">
                        <LockIcon className="ml-2 mr-2 absolute inset-y-7 pointer-events-none" />
                        <Input
                            className="w-full p-1 pl-8 border border-black mt-5"
                            type="password"
                            name="confirmPassword"
                            value={password.confirmPassword}
                            onChange={changeEventHandler}
                            placeholder="Confirm your password"
                            autoComplete="new-password"
                        />
                        {errors.confirmPassword && (
                            <Typography className="text-sm text-red-500">{errors.confirmPassword}</Typography>
                        )}
                    </div>
                    <div className="py-5">
                        <CustomButton type="submit" className="w-full" disabled={isLoading}>
                            {isLoading ? (
                                <label className="flex items-center gap-4">
                                    Sending <LoaderCircle />
                                </label>
                            ) : (
                                <>Reset</>
                            )}
                        </CustomButton>
                    </div>
                    <Typography className="mt-5 text-center">
                        Back to{' '}
                        <Link to="/auth" className="ml-1 text-blue-500 hover:text-blue-800">
                            Login
                        </Link>
                    </Typography>
                </form>
            ) : (
                <div className="flex flex-col items-center justify-center w-full h-screen text-center">
                    <p className="text-lg font-bold">Reset token has expired</p>
                    <div className="my-5">
                        <CustomButton onClick={() => navigate('/')}>Go back to sign in</CustomButton>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ResetPassword;
