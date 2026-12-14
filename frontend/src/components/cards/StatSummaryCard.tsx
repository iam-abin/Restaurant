import { Tooltip } from '@mui/material';

interface StatSummaryCardProps {
    title: string;
    value: number | string;
    subtitle?: string;
    valueClassName?: string;
    isLoading?: boolean;
    error?: string | null;
}

const StatSummaryCard: React.FC<StatSummaryCardProps> = ({
    title,
    value,
    subtitle,
    valueClassName = 'text-slate-900',
    isLoading = false,
    error = null,
}) => {
    const formattedValue = typeof value === 'number' ? value.toLocaleString('en-IN') : value;

    return (
        <div
            className={`rounded-2xl border shadow-sm p-5 transition-colors ${
                error ? 'bg-rose-50/40 border-rose-200/90' : 'bg-white border-slate-200/90'
            }`}
        >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
            {error ? (
                <Tooltip title={error} arrow>
                    <p className="text-sm font-semibold text-rose-600 mt-2">Something went wrong</p>
                </Tooltip>
            ) : isLoading ? (
                <div className="mt-2 h-7 w-16 rounded-lg bg-slate-200/80 animate-pulse" />
            ) : (
                <p className={`text-2xl font-bold mt-1 ${valueClassName}`}>{formattedValue}</p>
            )}
            {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
        </div>
    );
};

export default StatSummaryCard;
