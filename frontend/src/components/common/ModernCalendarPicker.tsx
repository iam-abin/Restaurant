import { useMemo, useState } from 'react';
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { Popover } from '@mui/material';

const MONTH_NAMES = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const toYmd = (year: number, monthIndex: number, day: number): string =>
    `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const formatDisplayDate = (ymd?: string): string => {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return 'Select date';
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
    });
};

const shiftYmd = (baseYmd: string, deltaDays: number): string => {
    const [y, m, d] = baseYmd.split('-').map(Number);
    const dt = new Date(y, m - 1, d + deltaDays);
    return toYmd(dt.getFullYear(), dt.getMonth(), dt.getDate());
};

type RangeProps = {
    mode: 'range';
    startDate: string;
    endDate: string;
    onRangeChange: (start: string, end: string) => void;
    onApply?: (start: string, end: string) => void;
    minDate?: string;
    maxDate?: string;
    disabled?: boolean;
};

type SingleProps = {
    mode: 'single';
    value: string;
    onChange: (date: string) => void;
    minDate?: string;
    maxDate?: string;
    placeholder?: string;
    disabled?: boolean;
};

type ModernCalendarPickerProps = RangeProps | SingleProps;

const ModernCalendarPicker: React.FC<ModernCalendarPickerProps> = (props) => {
    const now = new Date();
    const todayYmd = toYmd(now.getFullYear(), now.getMonth(), now.getDate());

    const initialFocus =
        props.mode === 'range' ? props.endDate || props.startDate || todayYmd : props.value || todayYmd;
    const [initY, initM] = initialFocus.split('-').map(Number);

    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [viewYear, setViewYear] = useState<number>(initY || now.getFullYear());
    const [viewMonth, setViewMonth] = useState<number>((initM ? initM - 1 : now.getMonth()) || 0);

    const [draftStart, setDraftStart] = useState<string>(props.mode === 'range' ? props.startDate : '');
    const [draftEnd, setDraftEnd] = useState<string>(props.mode === 'range' ? props.endDate : '');
    const [pickingStep, setPickingStep] = useState<'start' | 'end'>('start');
    const [hoveredDate, setHoveredDate] = useState<string | null>(null);

    const open = Boolean(anchorEl);

    const handleOpen = (event: React.MouseEvent<HTMLElement>): void => {
        if (props.disabled) return;
        const focusYmd =
            props.mode === 'range' ? props.startDate || props.endDate || todayYmd : props.value || todayYmd;
        const [y, m] = focusYmd.split('-').map(Number);
        if (y && m) {
            setViewYear(y);
            setViewMonth(m - 1);
        }
        if (props.mode === 'range') {
            setDraftStart(props.startDate);
            setDraftEnd(props.endDate);
            setPickingStep('start');
        }
        setHoveredDate(null);
        setAnchorEl(event.currentTarget);
    };

    const handleClose = (): void => {
        setAnchorEl(null);
        setHoveredDate(null);
    };

    const handlePrevMonth = (): void => {
        if (viewMonth === 0) {
            setViewMonth(11);
            setViewYear((y) => y - 1);
        } else {
            setViewMonth((m) => m - 1);
        }
    };

    const handleNextMonth = (): void => {
        if (viewMonth === 11) {
            setViewMonth(0);
            setViewYear((y) => y + 1);
        } else {
            setViewMonth((m) => m + 1);
        }
    };

    const calendarCells = useMemo(() => {
        const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
        const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        const cells: { key: string; day: number | null; ymd: string | null }[] = [];

        for (let i = 0; i < firstDayOfWeek; i += 1) {
            cells.push({ key: `pad-${i}`, day: null, ymd: null });
        }
        for (let d = 1; d <= daysInMonth; d += 1) {
            const ymd = toYmd(viewYear, viewMonth, d);
            cells.push({ key: ymd, day: d, ymd });
        }
        return cells;
    }, [viewYear, viewMonth]);

    const isDateDisabled = (ymd: string): boolean => {
        if (props.minDate && ymd < props.minDate) return true;
        if (props.maxDate && ymd > props.maxDate) return true;
        if (props.mode === 'range' && pickingStep === 'end' && draftStart && ymd < draftStart) {
            return true;
        }
        return false;
    };

    const handleDayClick = (ymd: string): void => {
        if (isDateDisabled(ymd)) return;

        if (props.mode === 'single') {
            props.onChange(ymd);
            handleClose();
            return;
        }

        if (pickingStep === 'start') {
            setDraftStart(ymd);
            if (!draftEnd || ymd > draftEnd) {
                setDraftEnd('');
            }
            setPickingStep('end');
            return;
        }

        // End date on or after start date is enforced by isDateDisabled
        setDraftEnd(ymd);
        props.onRangeChange(draftStart, ymd);
    };

    const applyPresetDays = (daysBack: number): void => {
        if (props.mode !== 'range') return;
        const end = props.maxDate && todayYmd > props.maxDate ? props.maxDate : todayYmd;
        const start = shiftYmd(end, -daysBack);
        const clampedStart = props.minDate && start < props.minDate ? props.minDate : start;
        if (clampedStart > end) return;
        setDraftStart(clampedStart);
        setDraftEnd(end);
        setPickingStep('start');
        props.onRangeChange(clampedStart, end);
        props.onApply?.(clampedStart, end);
        handleClose();
    };

    const handleConfirmRange = (): void => {
        if (props.mode !== 'range') return;
        if (!draftStart || !draftEnd || draftStart > draftEnd) return;
        props.onRangeChange(draftStart, draftEnd);
        props.onApply?.(draftStart, draftEnd);
        handleClose();
    };

    const effectivePreviewEnd =
        props.mode === 'range' && pickingStep === 'end' && hoveredDate && hoveredDate >= draftStart
            ? hoveredDate
            : draftEnd;

    const yearOptions = Array.from({ length: 12 }, (_, idx) => now.getFullYear() - 8 + idx);

    return (
        <>
            <button
                type="button"
                disabled={props.disabled}
                onClick={handleOpen}
                className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:border-emerald-500 text-xs font-semibold text-slate-800 transition-colors cursor-pointer disabled:opacity-50 shadow-sm"
            >
                <CalendarMonthOutlinedIcon sx={{ fontSize: 16 }} className="text-emerald-600 shrink-0" />
                {props.mode === 'range' ? (
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <span>{formatDisplayDate(props.startDate)}</span>
                        <ArrowForwardIcon sx={{ fontSize: 13 }} className="text-slate-400" />
                        <span>{formatDisplayDate(props.endDate)}</span>
                    </span>
                ) : (
                    <span className="tabular-nums">
                        {props.value ? formatDisplayDate(props.value) : props.placeholder || 'Select date'}
                    </span>
                )}
            </button>

            <Popover
                open={open}
                anchorEl={anchorEl}
                onClose={handleClose}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
                slotProps={{
                    paper: {
                        sx: {
                            mt: 1,
                            borderRadius: '16px',
                            overflow: 'hidden',
                            width: 332,
                            boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.25)',
                        },
                    },
                }}
            >
                <div className="bg-white p-4 space-y-3 border border-slate-200">
                    {props.mode === 'range' && (
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                onClick={() => setPickingStep('start')}
                                className={`px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer ${
                                    pickingStep === 'start'
                                        ? 'border-emerald-600 bg-emerald-50'
                                        : 'border-slate-200 bg-slate-50'
                                }`}
                            >
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    Start Date
                                </p>
                                <p className="text-xs font-bold text-slate-900 tabular-nums">
                                    {formatDisplayDate(draftStart)}
                                </p>
                            </button>
                            <button
                                type="button"
                                onClick={() => draftStart && setPickingStep('end')}
                                className={`px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer ${
                                    pickingStep === 'end'
                                        ? 'border-emerald-600 bg-emerald-50'
                                        : 'border-slate-200 bg-slate-50'
                                }`}
                            >
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                    End Date (&ge; Start)
                                </p>
                                <p className="text-xs font-bold text-slate-900 tabular-nums">
                                    {draftEnd ? formatDisplayDate(draftEnd) : 'Pick end day'}
                                </p>
                            </button>
                        </div>
                    )}

                    {/* Month / Year Controls */}
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={handlePrevMonth}
                            className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                            aria-label="Previous month"
                        >
                            <ChevronLeftIcon fontSize="small" />
                        </button>

                        <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-slate-900">{MONTH_NAMES[viewMonth]}</span>
                            <select
                                value={viewYear}
                                onChange={(e) => setViewYear(Number(e.target.value))}
                                className="px-1.5 py-0.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 cursor-pointer focus:outline-none"
                                aria-label="Select year"
                            >
                                {yearOptions.map((yr) => (
                                    <option key={yr} value={yr}>
                                        {yr}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <button
                            type="button"
                            onClick={handleNextMonth}
                            className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                            aria-label="Next month"
                        >
                            <ChevronRightIcon fontSize="small" />
                        </button>
                    </div>

                    {/* Weekday Headers */}
                    <div className="grid grid-cols-7 gap-1 text-center">
                        {WEEKDAYS.map((dayName) => (
                            <span
                                key={dayName}
                                className="text-[10px] font-bold uppercase tracking-wider text-slate-400 py-1"
                            >
                                {dayName}
                            </span>
                        ))}

                        {calendarCells.map((cell) => {
                            if (!cell.ymd || cell.day === null) {
                                return <div key={cell.key} className="h-8" />;
                            }
                            const ymd = cell.ymd;
                            const disabled = isDateDisabled(ymd);
                            const isStart = props.mode === 'range' && ymd === draftStart;
                            const isEnd = props.mode === 'range' && ymd === effectivePreviewEnd;
                            const isSelectedSingle = props.mode === 'single' && ymd === props.value;
                            const isEndpoint = isStart || isEnd || isSelectedSingle;
                            const isInRange =
                                props.mode === 'range' &&
                                Boolean(draftStart && effectivePreviewEnd) &&
                                ymd > draftStart &&
                                ymd < effectivePreviewEnd;
                            const isToday = ymd === todayYmd;

                            return (
                                <button
                                    key={cell.key}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => handleDayClick(ymd)}
                                    onMouseEnter={() =>
                                        props.mode === 'range' && pickingStep === 'end' && setHoveredDate(ymd)
                                    }
                                    className={`h-8 text-xs font-semibold transition-all flex items-center justify-center ${
                                        isEndpoint
                                            ? 'rounded-lg bg-emerald-600 text-white font-bold shadow-sm'
                                            : isInRange
                                              ? 'bg-emerald-50 text-emerald-700 rounded-md'
                                              : 'rounded-lg text-slate-700 hover:bg-slate-100'
                                    } ${isToday && !isEndpoint ? 'ring-1 ring-emerald-500/60' : ''} ${
                                        disabled
                                            ? 'opacity-30 cursor-not-allowed hover:bg-transparent'
                                            : 'cursor-pointer'
                                    }`}
                                >
                                    {cell.day}
                                </button>
                            );
                        })}
                    </div>

                    {props.mode === 'range' && (
                        <>
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => applyPresetDays(0)}
                                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                                >
                                    Today
                                </button>
                                <button
                                    type="button"
                                    onClick={() => applyPresetDays(6)}
                                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                                >
                                    Last 7 Days
                                </button>
                                <button
                                    type="button"
                                    onClick={() => applyPresetDays(29)}
                                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 cursor-pointer"
                                >
                                    Last 30 Days
                                </button>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                <span className="text-[11px] text-slate-500">Same day or end &ge; start</span>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={handleClose}
                                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!draftStart || !draftEnd || draftStart > draftEnd}
                                        onClick={handleConfirmRange}
                                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
                                    >
                                        Apply
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </Popover>
        </>
    );
};

export default ModernCalendarPicker;
