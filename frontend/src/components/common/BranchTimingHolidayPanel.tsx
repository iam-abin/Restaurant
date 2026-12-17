import React, { useCallback, useEffect, useState } from 'react';
import { Button, Chip, CircularProgress } from '@mui/material';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import {
    getBranchTimingApi,
    markBranchHolidayApi,
    removeBranchHolidayApi,
    resetBranchTimingApi,
    updateBranchTimingApi,
} from '../../api/apiMethods/restaurant';
import { IBranchHoliday, IBranchTimingInfo, IDayTiming } from '../../types';
import { hotToastMessage } from '../../utils';
import { useConfirmationContext } from '../../context/confirmationContext';
import WeeklyTimingEditor, {
    createDefaultWeeklyTimingState,
    validateWeeklyTiming,
} from './WeeklyTimingEditor';

const getTodayIsoDate = (): string => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

interface IBranchTimingHolidayPanelProps {
    restaurantId: string;
    branchName?: string;
    accentColor?: 'indigo' | 'emerald';
    onUpdated?: (timing: IBranchTimingInfo) => void;
}

const BranchTimingHolidayPanel: React.FC<IBranchTimingHolidayPanelProps> = ({
    restaurantId,
    branchName,
    accentColor = 'emerald',
    onUpdated,
}) => {
    const { showConfirmation } = useConfirmationContext();
    const [timingInfo, setTimingInfo] = useState<IBranchTimingInfo | null>(null);
    const [draftWeekly, setDraftWeekly] = useState<IDayTiming[]>(createDefaultWeeklyTimingState());
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isSavingTiming, setIsSavingTiming] = useState<boolean>(false);
    const [isResetting, setIsResetting] = useState<boolean>(false);

    const [holidayDate, setHolidayDate] = useState<string>(getTodayIsoDate());
    const [holidayReason, setHolidayReason] = useState<string>('');
    const [isSavingHoliday, setIsSavingHoliday] = useState<boolean>(false);

    const applyTimingResponse = useCallback(
        (info: IBranchTimingInfo) => {
            setTimingInfo(info);
            setDraftWeekly(info.weeklyTiming);
            onUpdated?.(info);
        },
        [onUpdated],
    );

    const loadTiming = useCallback(async () => {
        if (!restaurantId) return;
        setIsLoading(true);
        try {
            const res = await getBranchTimingApi(restaurantId);
            if (res.data) {
                setTimingInfo(res.data);
                setDraftWeekly(res.data.weeklyTiming);
            }
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to load branch timings', 'error');
        } finally {
            setIsLoading(false);
        }
    }, [restaurantId]);

    useEffect(() => {
        void loadTiming();
    }, [loadTiming]);

    const handleSaveTiming = async (): Promise<void> => {
        const validationError = validateWeeklyTiming(draftWeekly);
        if (validationError) {
            hotToastMessage(validationError, 'error');
            return;
        }

        setIsSavingTiming(true);
        try {
            const res = await updateBranchTimingApi(restaurantId, draftWeekly);
            if (res.data) {
                applyTimingResponse(res.data);
            }
            hotToastMessage(res.message || 'Branch timing updated successfully', 'success');
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to update branch timing', 'error');
        } finally {
            setIsSavingTiming(false);
        }
    };

    const handleResetToDefault = (): void => {
        showConfirmation({
            title: 'Reset to SuperAdmin default timing?',
            description: `${branchName || 'This branch'} will discard its custom weekly hours and use the SuperAdmin default schedule.`,
            okayText: 'Reset to Default',
            closeText: 'Cancel',
            onAgree: async () => {
                setIsResetting(true);
                try {
                    const res = await resetBranchTimingApi(restaurantId);
                    if (res.data) {
                        applyTimingResponse(res.data);
                    }
                    hotToastMessage(res.message || 'Reset to SuperAdmin default timing', 'success');
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to reset timing', 'error');
                } finally {
                    setIsResetting(false);
                }
            },
        });
    };

    const handleMarkHoliday = async (e: React.FormEvent): Promise<void> => {
        e.preventDefault();
        const trimmedReason = holidayReason.trim();
        if (!holidayDate) {
            hotToastMessage('Please select a holiday date', 'error');
            return;
        }
        if (trimmedReason.length < 2) {
            hotToastMessage('Please enter a holiday reason (at least 2 characters)', 'error');
            return;
        }

        setIsSavingHoliday(true);
        try {
            const res = await markBranchHolidayApi(restaurantId, {
                date: holidayDate,
                reason: trimmedReason,
            });
            if (res.data) {
                applyTimingResponse(res.data);
            }
            setHolidayReason('');
            hotToastMessage(res.message || 'Holiday marked successfully', 'success');
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to mark holiday', 'error');
        } finally {
            setIsSavingHoliday(false);
        }
    };

    const handleRemoveHoliday = async (holiday: IBranchHoliday): Promise<void> => {
        setIsSavingHoliday(true);
        try {
            const res = await removeBranchHolidayApi(restaurantId, holiday.date);
            if (res.data) {
                applyTimingResponse(res.data);
            }
            hotToastMessage(res.message || 'Holiday removed', 'success');
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to remove holiday', 'error');
        } finally {
            setIsSavingHoliday(false);
        }
    };

    if (isLoading) {
        return (
            <div className="py-10 flex justify-center items-center gap-2 text-xs text-slate-500">
                <CircularProgress size={20} />
                <span>Loading branch timings &amp; holidays...</span>
            </div>
        );
    }

    const todayStr = getTodayIsoDate();
    const isBusy = isSavingTiming || isResetting || isSavingHoliday;
    const primaryBtnColor = accentColor === 'indigo' ? '#4f46e5' : '#059669';
    const primaryBtnHover = accentColor === 'indigo' ? '#4338ca' : '#047857';

    return (
        <div className="space-y-6">
            {/* Weekly Schedule Card */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                        <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                                accentColor === 'indigo'
                                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                        >
                            <ScheduleOutlinedIcon fontSize="small" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-bold text-slate-900">Weekly Operating Hours</h3>
                                <Chip
                                    size="small"
                                    label={
                                        timingInfo?.usesDefaultTiming
                                            ? 'SuperAdmin Default'
                                            : 'Custom Branch Timing'
                                    }
                                    color={timingInfo?.usesDefaultTiming ? 'default' : 'primary'}
                                    variant="outlined"
                                />
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {timingInfo?.usesDefaultTiming
                                    ? 'Automatically inherits SuperAdmin default hours unless customized.'
                                    : 'This branch uses a custom weekly schedule. Reset anytime to inherit defaults.'}
                            </p>
                        </div>
                    </div>

                    <Button
                        type="button"
                        size="small"
                        variant="outlined"
                        disabled={isBusy || Boolean(timingInfo?.usesDefaultTiming)}
                        startIcon={<RestartAltOutlinedIcon fontSize="small" />}
                        onClick={handleResetToDefault}
                        sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600 }}
                    >
                        Reset to Default
                    </Button>
                </div>

                <WeeklyTimingEditor weeklyTiming={draftWeekly} onChange={setDraftWeekly} disabled={isBusy} />

                <div className="flex justify-end pt-1">
                    <Button
                        type="button"
                        variant="contained"
                        disabled={isBusy}
                        onClick={handleSaveTiming}
                        sx={{
                            backgroundColor: primaryBtnColor,
                            '&:hover': { backgroundColor: primaryBtnHover },
                            textTransform: 'none',
                            fontWeight: 600,
                            borderRadius: '10px',
                            px: 2.5,
                        }}
                    >
                        {isSavingTiming ? 'Saving Timing...' : 'Save Branch Timing'}
                    </Button>
                </div>
            </section>

            {/* Holidays & Reason Card */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center">
                            <EventBusyOutlinedIcon fontSize="small" />
                        </div>
                        <div>
                            <h3 className="text-base font-bold text-slate-900">Holidays &amp; Closures</h3>
                            <p className="text-xs text-slate-500">
                                Mark a specific date (or today) as a holiday with a reason shown to customers.
                            </p>
                        </div>
                    </div>
                </div>

                {timingInfo?.todayHoliday && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-3">
                        <div>
                            <span className="font-bold">Marked Holiday Today ({todayStr}):</span>{' '}
                            {timingInfo.todayHoliday.reason}
                        </div>
                        <Button
                            size="small"
                            color="error"
                            variant="outlined"
                            disabled={isBusy}
                            onClick={() => void handleRemoveHoliday(timingInfo.todayHoliday!)}
                            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px' }}
                        >
                            Clear Today
                        </Button>
                    </div>
                )}

                <form
                    onSubmit={handleMarkHoliday}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                    <div className="sm:col-span-4 space-y-1">
                        <div className="flex items-center justify-between">
                            <label
                                htmlFor={`holiday-date-${restaurantId}`}
                                className="text-xs font-semibold text-slate-700"
                            >
                                Holiday Date
                            </label>
                            <button
                                type="button"
                                onClick={() => setHolidayDate(todayStr)}
                                className="text-[11px] font-semibold text-indigo-600 hover:underline"
                            >
                                Set Today
                            </button>
                        </div>
                        <input
                            id={`holiday-date-${restaurantId}`}
                            type="date"
                            value={holidayDate}
                            disabled={isBusy}
                            onChange={(e) => setHolidayDate(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="sm:col-span-5 space-y-1">
                        <label
                            htmlFor={`holiday-reason-${restaurantId}`}
                            className="block text-xs font-semibold text-slate-700"
                        >
                            Holiday Reason
                        </label>
                        <input
                            id={`holiday-reason-${restaurantId}`}
                            type="text"
                            value={holidayReason}
                            disabled={isBusy}
                            maxLength={200}
                            placeholder="e.g. Festival closure / Kitchen maintenance"
                            onChange={(e) => setHolidayReason(e.target.value)}
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div className="sm:col-span-3">
                        <Button
                            type="submit"
                            fullWidth
                            variant="contained"
                            color="error"
                            disabled={isBusy}
                            sx={{
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: '10px',
                                py: 1,
                            }}
                        >
                            {isSavingHoliday ? 'Saving...' : 'Mark Holiday'}
                        </Button>
                    </div>
                </form>

                <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700">
                        Scheduled Holidays ({timingInfo?.holidays?.length ?? 0})
                    </p>
                    {!timingInfo?.holidays || timingInfo.holidays.length === 0 ? (
                        <p className="text-xs text-slate-400 py-2">No holidays marked for this branch.</p>
                    ) : (
                        <div className="divide-y divide-slate-200/80 rounded-xl border border-slate-200 overflow-hidden">
                            {timingInfo.holidays.map((holiday) => (
                                <div
                                    key={holiday.date}
                                    className="px-4 py-2.5 flex items-center justify-between gap-3 bg-slate-50/50"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-bold text-slate-800 font-mono">
                                                {holiday.date}
                                            </span>
                                            {holiday.date === todayStr && (
                                                <Chip size="small" label="Today" color="error" />
                                            )}
                                        </div>
                                        <p className="text-xs text-slate-600 mt-0.5 break-words">
                                            {holiday.reason}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleRemoveHoliday(holiday)}
                                        aria-label={`Remove holiday on ${holiday.date}`}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                    >
                                        <DeleteOutlineOutlinedIcon fontSize="small" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};

export default BranchTimingHolidayPanel;
