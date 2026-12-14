import { Tooltip } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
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
    accentClass = 'bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100',
}) => {
    const formattedNumber = typeof number === 'number' ? number.toLocaleString('en-IN') : number;

    return (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md transition-all p-5 flex items-start justify-between gap-4 min-w-[240px] flex-1">
            <div className="flex items-center gap-4 min-w-0">
                <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${accentClass}`}
                >
                    {icon}
                </div>
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
                        {title}
                    </p>
                    <div className="mt-1 flex items-baseline gap-1 text-2xl font-bold text-slate-900">
                        {symbol && (
                            <span className="text-base text-slate-600 flex items-center">{symbol}</span>
                        )}
                        <span>{formattedNumber}</span>
                    </div>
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
