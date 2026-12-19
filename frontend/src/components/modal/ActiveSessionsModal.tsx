import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { CircularProgress, Dialog, IconButton, Skeleton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import DevicesOutlinedIcon from '@mui/icons-material/DevicesOutlined';
import LaptopMacOutlinedIcon from '@mui/icons-material/LaptopMacOutlined';
import PhoneAndroidOutlinedIcon from '@mui/icons-material/PhoneAndroidOutlined';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import PowerSettingsNewOutlinedIcon from '@mui/icons-material/PowerSettingsNewOutlined';

import {
    getActiveSessionsApi,
    getUserSessionsAdminApi,
    logoutAllSessionsApi,
    logoutAllUserSessionsAdminApi,
    revokeSessionApi,
    revokeUserSessionAdminApi,
} from '../../api/apiMethods';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { resetAuth } from '../../redux/slice/authSlice';
import { clearCart } from '../../redux/slice/cartSlice';
import { clearAdminDashboard } from '../../redux/slice/dashboardSlice';
import { clearMenus } from '../../redux/slice/menusSlice';
import { clearRestaurantOrdersList } from '../../redux/slice/orderSlice';
import { clearOtpTokenTimer } from '../../redux/slice/otpTokenSlice';
import { clearProfile, clearUserProfileList } from '../../redux/slice/profileSlice';
import { clearRestaurant, clearRestaurantList } from '../../redux/slice/restaurantSlice';
import { IAdminSessionTargetUser, ISessionsResponse, IUserSession, UserRole } from '../../types';
import { checkRole, hotToastMessage } from '../../utils';
import { useConfirmationContext } from '../../context/confirmationContext';
import ApiErrorState from '../common/ApiErrorState';

interface ActiveSessionsModalProps {
    isOpen: boolean;
    onClose: () => void;
    targetUser?: IAdminSessionTargetUser | null;
}

const formatTimestamp = (iso: string): string => {
    try {
        return new Date(iso).toLocaleString(undefined, {
            dateStyle: 'medium',
            timeStyle: 'short',
        });
    } catch {
        return iso;
    }
};

const getDeviceIcon = (deviceName: string): React.ReactNode => {
    if (/iOS|Android|iPadOS/i.test(deviceName)) {
        return <PhoneAndroidOutlinedIcon fontSize="small" />;
    }
    if (/API Client/i.test(deviceName)) {
        return <TerminalOutlinedIcon fontSize="small" />;
    }
    return <LaptopMacOutlinedIcon fontSize="small" />;
};

const ActiveSessionsModal: React.FC<ActiveSessionsModalProps> = ({ isOpen, onClose, targetUser = null }) => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const { showConfirmation } = useConfirmationContext();
    const currentUser = useAppSelector((state) => state.authReducer.authData);
    const isAdminInspection = Boolean(targetUser?._id);

    const [sessions, setSessions] = useState<IUserSession[]>([]);
    const [maxDevices, setMaxDevices] = useState<number>(2);
    const [resolvedTarget, setResolvedTarget] = useState<IAdminSessionTargetUser | null>(targetUser);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [revokingId, setRevokingId] = useState<string | null>(null);
    const [isLoggingOutAll, setIsLoggingOutAll] = useState<boolean>(false);

    useEffect(() => {
        setResolvedTarget(targetUser);
    }, [targetUser]);

    const getLoginPathForRole = useCallback((): string => {
        if (
            checkRole(UserRole.SUPER_ADMIN, currentUser?.role) ||
            checkRole(UserRole.ADMIN, currentUser?.role)
        ) {
            return '/auth/super-admin';
        }
        if (
            checkRole(UserRole.BRANCH_ADMIN, currentUser?.role) ||
            checkRole(UserRole.BRANCH_EXECUTIVE, currentUser?.role) ||
            checkRole(UserRole.RESTAURANT, currentUser?.role)
        ) {
            return '/auth/branch';
        }
        return '/auth';
    }, [currentUser?.role]);

    const clearClientAuthState = useCallback((): void => {
        dispatch(resetAuth());
        dispatch(clearProfile());
        dispatch(clearMenus());
        dispatch(clearCart());
        dispatch(clearRestaurant());
        dispatch(clearRestaurantOrdersList());
        dispatch(clearAdminDashboard());
        dispatch(clearUserProfileList());
        dispatch(clearRestaurantList());
        dispatch(clearOtpTokenTimer());
    }, [dispatch]);

    const fetchSessions = useCallback(async (): Promise<void> => {
        setIsLoading(true);
        setError(null);
        try {
            const response = targetUser?._id
                ? await getUserSessionsAdminApi(targetUser._id)
                : await getActiveSessionsApi();
            const payload = response.data as ISessionsResponse;
            setSessions(payload?.sessions ?? []);
            setMaxDevices(payload?.maxDevices ?? 2);
            if (payload?.targetUser) {
                setResolvedTarget(payload.targetUser);
            }
        } catch (err: unknown) {
            setError((err as Error).message || 'Unable to load active sessions.');
        } finally {
            setIsLoading(false);
        }
    }, [targetUser?._id]);

    useEffect(() => {
        if (isOpen) {
            void fetchSessions();
        }
    }, [isOpen, fetchSessions]);

    const performRevokeSession = async (session: IUserSession): Promise<void> => {
        setRevokingId(session.sessionId);
        try {
            const response = targetUser?._id
                ? await revokeUserSessionAdminApi(targetUser._id, session.sessionId)
                : await revokeSessionApi(session.sessionId);
            hotToastMessage(response.message, 'success');
            const revokeData = response.data as { revokedCurrentSession?: boolean } | undefined;
            const revokedSelf = targetUser?._id
                ? Boolean(revokeData?.revokedCurrentSession)
                : session.isCurrent;
            if (revokedSelf) {
                clearClientAuthState();
                onClose();
                navigate(getLoginPathForRole());
                return;
            }
            setSessions((prev) => prev.filter((item) => item.sessionId !== session.sessionId));
        } catch (err: unknown) {
            hotToastMessage((err as Error).message, 'error');
        } finally {
            setRevokingId(null);
        }
    };

    const handleRevokeSessionClick = (session: IUserSession): void => {
        const displayName = resolvedTarget?.name || targetUser?.name;
        const deviceLabel = session.deviceName || 'this device';

        showConfirmation({
            title: isAdminInspection
                ? `Revoke session on ${deviceLabel}?`
                : session.isCurrent
                  ? 'Sign out of this device?'
                  : `Logout session on ${deviceLabel}?`,
            description: isAdminInspection
                ? `The active session on ${deviceLabel} for ${displayName || 'this user'} will be revoked immediately.`
                : session.isCurrent
                  ? `Your active session on ${deviceLabel} will end immediately and you will be redirected to sign in.`
                  : `The active session on ${deviceLabel} will be signed out immediately.`,
            closeText: 'Cancel',
            okayText: isAdminInspection ? 'Revoke Session' : session.isCurrent ? 'Sign Out' : 'Logout Device',
            onAgree: () => performRevokeSession(session),
        });
    };

    const performLogoutAll = async (): Promise<void> => {
        setIsLoggingOutAll(true);
        try {
            const response = targetUser?._id
                ? await logoutAllUserSessionsAdminApi(targetUser._id)
                : await logoutAllSessionsApi();
            hotToastMessage(response.message, 'success');
            const bulkData = response.data as { revokedCurrentSession?: boolean } | undefined;
            if (targetUser?._id && !bulkData?.revokedCurrentSession) {
                setSessions([]);
                return;
            }
            clearClientAuthState();
            onClose();
            navigate(getLoginPathForRole());
        } catch (err: unknown) {
            hotToastMessage((err as Error).message, 'error');
        } finally {
            setIsLoggingOutAll(false);
        }
    };

    const handleLogoutAllClick = (): void => {
        const displayName = resolvedTarget?.name || targetUser?.name;
        showConfirmation({
            title: isAdminInspection
                ? `Revoke all sessions for ${displayName || 'this user'}?`
                : 'Sign out from all devices?',
            description: isAdminInspection
                ? `All ${sessions.length} active device sessions for this user will be revoked immediately.`
                : `All ${sessions.length} active device sessions (including this device) will be signed out immediately.`,
            closeText: 'Cancel',
            okayText: isAdminInspection ? 'Revoke All' : 'Logout All',
            onAgree: performLogoutAll,
        });
    };

    const usagePercent = Math.min(100, Math.round((sessions.length / Math.max(maxDevices, 1)) * 100));

    return (
        <Dialog
            open={isOpen}
            onClose={() => !isLoggingOutAll && onClose()}
            maxWidth="sm"
            fullWidth
            PaperProps={{
                sx: {
                    borderRadius: '20px',
                    overflow: 'hidden',
                },
            }}
        >
            <div className="bg-white text-slate-900">
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center shrink-0">
                            <DevicesOutlinedIcon fontSize="small" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-base font-bold text-slate-900 truncate">
                                {isAdminInspection
                                    ? `Sessions — ${resolvedTarget?.name || targetUser?.name || 'User'}`
                                    : 'Active Device Sessions'}
                            </h2>
                            <p className="text-xs text-slate-500 truncate">
                                {isAdminInspection
                                    ? `${resolvedTarget?.email || targetUser?.email || ''} (${resolvedTarget?.role || targetUser?.role || 'user'}) · Max ${maxDevices} devices`
                                    : `Each account can stay logged in on up to ${maxDevices} devices simultaneously.`}
                            </p>
                        </div>
                    </div>
                    <IconButton
                        size="small"
                        onClick={onClose}
                        disabled={isLoggingOutAll}
                        aria-label="Close active sessions"
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </div>

                <div className="p-6 space-y-4">
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-slate-600">Connected Devices</span>
                            <span
                                className={
                                    sessions.length >= maxDevices ? 'text-amber-600' : 'text-emerald-600'
                                }
                            >
                                {sessions.length} / {maxDevices} active
                            </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                            <div
                                className={`h-full rounded-full transition-all ${
                                    sessions.length >= maxDevices ? 'bg-amber-500' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${usagePercent}%` }}
                            />
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="space-y-3">
                            {[0, 1].map((idx) => (
                                <div
                                    key={idx}
                                    className="rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-4"
                                >
                                    <div className="flex items-center gap-3 flex-1">
                                        <Skeleton variant="rounded" width={40} height={40} />
                                        <div className="flex-1 space-y-1.5">
                                            <Skeleton variant="text" width="55%" height={20} />
                                            <Skeleton variant="text" width="75%" height={16} />
                                        </div>
                                    </div>
                                    <Skeleton variant="rounded" width={88} height={32} />
                                </div>
                            ))}
                        </div>
                    ) : error ? (
                        <ApiErrorState message={error} onRetry={fetchSessions} />
                    ) : sessions.length === 0 ? (
                        <div className="py-8 text-center text-sm text-slate-500">
                            No active sessions found.
                        </div>
                    ) : (
                        <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                            {sessions.map((session) => {
                                const isBusy = revokingId === session.sessionId || isLoggingOutAll;
                                return (
                                    <div
                                        key={session.sessionId}
                                        className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                    >
                                        <div className="flex items-start gap-3 min-w-0">
                                            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                                {getDeviceIcon(session.deviceName)}
                                            </div>
                                            <div className="min-w-0 space-y-0.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                                        {session.deviceName}
                                                    </p>
                                                    {session.isCurrent && (
                                                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            Current Device
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-slate-500">
                                                    IP: {session.ipAddress || 'Unknown'} &middot; Signed in{' '}
                                                    {formatTimestamp(session.createdAt)}
                                                </p>
                                                <p className="text-[11px] text-slate-400">
                                                    Last active: {formatTimestamp(session.lastActiveAt)}
                                                </p>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => handleRevokeSessionClick(session)}
                                            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 transition-colors shrink-0"
                                        >
                                            {revokingId === session.sessionId ? (
                                                <CircularProgress size={13} color="inherit" />
                                            ) : (
                                                <LogoutOutlinedIcon sx={{ fontSize: 15 }} />
                                            )}
                                            <span>
                                                {isAdminInspection
                                                    ? 'Revoke'
                                                    : session.isCurrent
                                                      ? 'Sign Out'
                                                      : 'Logout Device'}
                                            </span>
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <button
                        type="button"
                        disabled={sessions.length === 0 || isLoading || isLoggingOutAll}
                        onClick={handleLogoutAllClick}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-45 transition-colors"
                    >
                        {isLoggingOutAll ? (
                            <CircularProgress size={14} color="inherit" />
                        ) : (
                            <PowerSettingsNewOutlinedIcon sx={{ fontSize: 16 }} />
                        )}
                        <span>{isAdminInspection ? 'Revoke All Sessions' : 'Logout All Devices'}</span>
                    </button>

                    <button
                        type="button"
                        disabled={isLoggingOutAll}
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </Dialog>
    );
};

export default ActiveSessionsModal;
