import React, { useEffect, useState } from 'react';
import { Tooltip } from '@mui/material';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import { useThemeMode } from '../../context/themeContext';

interface IPortalLiveClockProps {
    accent?: 'indigo' | 'emerald';
}

const DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
});

const TIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
});

const PortalLiveClock: React.FC<IPortalLiveClockProps> = ({ accent = 'indigo' }) => {
    const [now, setNow] = useState<Date>(() => new Date());
    const { isDark } = useThemeMode();

    useEffect(() => {
        const timer = window.setInterval(() => {
            setNow(new Date());
        }, 1000);
        return () => window.clearInterval(timer);
    }, []);

    const dateLabel = DATE_FORMATTER.format(now);
    const timeLabel = TIME_FORMATTER.format(now).toUpperCase();

    const iconClass =
        accent === 'emerald'
            ? isDark
                ? 'text-emerald-400'
                : 'text-emerald-600'
            : isDark
              ? 'text-indigo-400'
              : 'text-indigo-600';

    const pillClass = isDark
        ? 'bg-slate-800/80 border-slate-700 text-slate-200'
        : 'bg-slate-50 border-slate-200 text-slate-700';

    return (
        <Tooltip title={`${dateLabel} · ${timeLabel}`} arrow>
            <div
                aria-label={`Current date and time: ${dateLabel}, ${timeLabel}`}
                className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold tabular-nums select-none shrink-0 ${pillClass}`}
            >
                <ScheduleOutlinedIcon className={iconClass} sx={{ fontSize: 15 }} />
                <span className="hidden md:inline">{dateLabel}</span>
                <span
                    aria-hidden="true"
                    className={`hidden md:inline ${isDark ? 'text-slate-600' : 'text-slate-300'}`}
                >
                    |
                </span>
                <span>{timeLabel}</span>
            </div>
        </Tooltip>
    );
};

export default PortalLiveClock;
