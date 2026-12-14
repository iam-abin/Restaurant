import { Tooltip } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ErrorOutlineOutlinedIcon from '@mui/icons-material/ErrorOutlineOutlined';
import { DashboardCardData } from '../../types';

interface IDashboardCardProps extends DashboardCardData {
    accentClass?: string;
}

const DashboardCard: React.FC<IDashboardCardProps> = ({
    title,
    number,
    icon,
    description,
    symbol,
    error,
    isLoading = false,
    accentClass = 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100',
}) => {
    const formattedNumber = typeof number === 'number' ? number.toLocaleString('en-IN') : number;

    return (
        <div
            className={`rounded-2xl border shadow-sm transition-all p-5 flex items-start justify-between gap-4 min-w-[240px] flex-1 ${
                error ? 'bg-rose-50/40 border-rose-200/90' : 'bg-white border-slate-200/90 hover:shadow-md'
            }`}
        >
            <div className="flex items-center gap-4 min-w-0">
                <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        error ? 'bg-rose-100 text-rose-600 ring-1 ring-rose-200' : accentClass
                    }`}
                >
                    {error ? <ErrorOutlineOutlinedIcon fontSize="small" /> : icon}
                </div>
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
                        {title}
                    </p>
                    {error ? (
                        <Tooltip title={error} arrow>
                            <p className="mt-1.5 text-sm font-semibold text-rose-600">Something went wrong</p>
                        </Tooltip>
                    ) : isLoading ? (
                        <div className="mt-2 h-7 w-24 rounded-lg bg-slate-200/80 animate-pulse" />
                    ) : (
                        <div className="mt-1 flex items-baseline gap-1 text-2xl font-bold text-slate-900">
                            {symbol && (
                                <span className="text-base text-slate-600 flex items-center">{symbol}</span>
                            )}
                            <span>{formattedNumber}</span>
                        </div>
                    )}
                </div>
            </div>
            {description && (
                <Tooltip title={description} arrow>
                    <button
                        type="button"
                        className="text-slate-400 hover:text-slate-600 transition-colors shrink-0"
                        aria-label={description}
                    >
                        <InfoOutlinedIcon sx={{ fontSize: 18 }} />
                    </button>
                </Tooltip>
            )}
        </div>
    );
};

export default DashboardCard;
