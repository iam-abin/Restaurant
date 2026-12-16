import React from 'react';
import { Button, Switch } from '@mui/material';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import { DAYS_OF_WEEK, DayOfWeek, IDayTiming } from '../../types';

const DAY_LABELS: Record<DayOfWeek, string> = {
    monday: 'Monday',
    tuesday: 'Tuesday',
    wednesday: 'Wednesday',
    thursday: 'Thursday',
    friday: 'Friday',
    saturday: 'Saturday',
    sunday: 'Sunday',
};

export const createDefaultWeeklyTimingState = (): IDayTiming[] =>
    DAYS_OF_WEEK.map((day) => ({
        day,
        isOpen: true,
        openTime: '09:00',
        closeTime: '22:00',
    }));

export const validateWeeklyTiming = (weeklyTiming: IDayTiming[]): string | null => {
    for (const item of weeklyTiming) {
        if (!item.isOpen) continue;
        if (!item.openTime || !item.closeTime) {
            return `Please set opening and closing times for ${DAY_LABELS[item.day]}.`;
        }
        if (item.openTime >= item.closeTime) {
            return `${DAY_LABELS[item.day]}: closing time must be later than opening time.`;
        }
    }
    return null;
};

interface IWeeklyTimingEditorProps {
    weeklyTiming: IDayTiming[];
    onChange: (nextTiming: IDayTiming[]) => void;
    disabled?: boolean;
}

const WeeklyTimingEditor: React.FC<IWeeklyTimingEditorProps> = ({
    weeklyTiming,
    onChange,
    disabled = false,
}) => {
    const handleDayUpdate = (day: DayOfWeek, patch: Partial<IDayTiming>): void => {
        onChange(weeklyTiming.map((item) => (item.day === day ? { ...item, ...patch } : item)));
    };

    const handleApplyMondayToAll = (): void => {
        const monday = weeklyTiming.find((item) => item.day === 'monday');
        if (!monday) return;
        onChange(
            weeklyTiming.map((item) => ({
                ...item,
                isOpen: monday.isOpen,
                openTime: monday.openTime,
                closeTime: monday.closeTime,
            })),
        );
    };

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                    Configure opening and closing times for each day of the week.
                </p>
                <Button
                    type="button"
                    size="small"
                    variant="text"
                    disabled={disabled}
                    startIcon={<ContentCopyOutlinedIcon sx={{ fontSize: 14 }} />}
                    onClick={handleApplyMondayToAll}
                    sx={{ textTransform: 'none', fontSize: '0.75rem', fontWeight: 600 }}
                >
                    Copy Monday to all days
                </Button>
            </div>

            <div className="divide-y divide-slate-200/80 rounded-2xl border border-slate-200 bg-slate-50/60 overflow-hidden">
                {weeklyTiming.map((row) => {
                    const hasInvalidRange = row.isOpen && row.openTime >= row.closeTime;
                    return (
                        <div
                            key={row.day}
                            className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                        >
                            <div className="flex items-center justify-between sm:justify-start gap-3 min-w-[170px]">
                                <span className="text-sm font-semibold text-slate-800 w-24">
                                    {DAY_LABELS[row.day]}
                                </span>
                                <div className="flex items-center gap-1.5">
                                    <Switch
                                        size="small"
                                        color="success"
                                        checked={row.isOpen}
                                        disabled={disabled}
                                        onChange={(e) =>
                                            handleDayUpdate(row.day, { isOpen: e.target.checked })
                                        }
                                        inputProps={{ 'aria-label': `Toggle ${DAY_LABELS[row.day]}` }}
                                    />
                                    <span
                                        className={`text-xs font-semibold w-12 ${
                                            row.isOpen ? 'text-emerald-700' : 'text-slate-400'
                                        }`}
                                    >
                                        {row.isOpen ? 'Open' : 'Closed'}
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                                <label className="flex items-center gap-1.5 text-xs text-slate-500">
                                    <span>From</span>
                                    <input
                                        type="time"
                                        value={row.openTime}
                                        disabled={disabled || !row.isOpen}
                                        onChange={(e) =>
                                            handleDayUpdate(row.day, { openTime: e.target.value })
                                        }
                                        className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:border-indigo-500"
                                    />
                                </label>
                                <span className="text-xs text-slate-400">to</span>
                                <label className="flex items-center gap-1.5 text-xs text-slate-500">
                                    <span>To</span>
                                    <input
                                        type="time"
                                        value={row.closeTime}
                                        disabled={disabled || !row.isOpen}
                                        onChange={(e) =>
                                            handleDayUpdate(row.day, { closeTime: e.target.value })
                                        }
                                        className={`px-2.5 py-1.5 rounded-lg border bg-white text-xs font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none ${
                                            hasInvalidRange
                                                ? 'border-rose-400 focus:border-rose-500'
                                                : 'border-slate-300 focus:border-indigo-500'
                                        }`}
                                    />
                                </label>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default WeeklyTimingEditor;
