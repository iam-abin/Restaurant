import { useState } from 'react';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import DateRangeOutlinedIcon from '@mui/icons-material/DateRangeOutlined';
import { FormControl, InputLabel, MenuItem, Select, SelectChangeEvent } from '@mui/material';

import { IAdminReportQuery, ReportPeriod } from '../../types';
import ModernCalendarPicker from './ModernCalendarPicker';

const PERIOD_OPTIONS: { key: ReportPeriod; label: string }[] = [
    { key: 'today', label: 'Today' },
    { key: 'week', label: 'This Week' },
    { key: 'month', label: 'This Month' },
    { key: 'year', label: 'One Year' },
    { key: 'custom', label: 'Custom Date' },
];

const formatLocalYmd = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

interface DashboardDateFilterProps {
    query: IAdminReportQuery;
    onChange: (nextQuery: IAdminReportQuery) => void;
    title?: string;
    subtitle?: string;
    rangeLabel?: string;
    availableYears?: number[];
}

const DashboardDateFilter: React.FC<DashboardDateFilterProps> = ({
    query,
    onChange,
    title = 'Performance Period',
    subtitle,
    rangeLabel,
    availableYears,
}) => {
    const todayYmd = formatLocalYmd(new Date());
    const yesterdayYmd = formatLocalYmd(new Date(Date.now() - 24 * 60 * 60 * 1000));
    const currentYear = new Date().getFullYear();
    const yearsList =
        availableYears && availableYears.length > 0 ? availableYears : [currentYear - 1, currentYear];

    const [customStart, setCustomStart] = useState<string>(query.startDate || yesterdayYmd);
    const [customEnd, setCustomEnd] = useState<string>(query.endDate || todayYmd);
    const [validationError, setValidationError] = useState<string | null>(null);

    const handlePeriodSelect = (period: ReportPeriod): void => {
        setValidationError(null);
        const tzOffsetMinutes = new Date().getTimezoneOffset();

        if (period === 'year') {
            onChange({
                period: 'year',
                year: query.year ?? currentYear,
                tzOffsetMinutes,
            });
            return;
        }

        if (period === 'custom') {
            if (customStart && customEnd && customStart <= customEnd) {
                onChange({
                    period: 'custom',
                    startDate: customStart,
                    endDate: customEnd,
                    tzOffsetMinutes,
                });
            } else {
                setCustomStart(todayYmd);
                setCustomEnd(todayYmd);
                onChange({
                    period: 'custom',
                    startDate: todayYmd,
                    endDate: todayYmd,
                    tzOffsetMinutes,
                });
            }
            return;
        }

        onChange({ period, tzOffsetMinutes });
    };

    const handleYearChange = (event: SelectChangeEvent<number>): void => {
        const year = Number(event.target.value);
        onChange({
            period: 'year',
            year,
            tzOffsetMinutes: new Date().getTimezoneOffset(),
        });
    };

    const applyRange = (start: string, end: string): void => {
        if (!start || !end) {
            setValidationError('Please select both Start and End dates.');
            return;
        }
        if (start > end) {
            setValidationError('End date must be on or after start date.');
            return;
        }
        setValidationError(null);
        onChange({
            period: 'custom',
            startDate: start,
            endDate: end,
            tzOffsetMinutes: new Date().getTimezoneOffset(),
        });
    };

    return (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-5 py-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0">
                        <DateRangeOutlinedIcon fontSize="small" />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-slate-900">{title}</h3>
                            {rangeLabel && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                                    <CalendarTodayOutlinedIcon sx={{ fontSize: 11 }} />
                                    {rangeLabel}
                                </span>
                            )}
                        </div>
                        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    {PERIOD_OPTIONS.map((option) => {
                        const active = query.period === option.key;
                        return (
                            <button
                                key={option.key}
                                type="button"
                                onClick={() => handlePeriodSelect(option.key)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                    active
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                {option.label}
                            </button>
                        );
                    })}

                    {query.period === 'year' && (
                        <FormControl variant="outlined" size="small" sx={{ minWidth: 110, ml: 0.5 }}>
                            <InputLabel id="dashboard-year-select-label">Year</InputLabel>
                            <Select
                                labelId="dashboard-year-select-label"
                                value={query.year ?? currentYear}
                                onChange={handleYearChange}
                                label="Year"
                            >
                                {yearsList.map((yr) => (
                                    <MenuItem key={yr} value={yr}>
                                        {yr}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    )}
                </div>
            </div>

            {query.period === 'custom' && (
                <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-3">
                    <ModernCalendarPicker
                        mode="range"
                        startDate={customStart}
                        endDate={customEnd}
                        maxDate={todayYmd}
                        onRangeChange={(start, end) => {
                            setValidationError(null);
                            setCustomStart(start);
                            setCustomEnd(end);
                        }}
                        onApply={(start, end) => applyRange(start, end)}
                    />
                    <span className="text-[11px] text-slate-500">
                        Select a single date or date range (End Date &ge; Start Date)
                    </span>
                    {validationError && (
                        <p className="text-xs font-medium text-rose-600">{validationError}</p>
                    )}
                </div>
            )}
        </div>
    );
};

export default DashboardDateFilter;
