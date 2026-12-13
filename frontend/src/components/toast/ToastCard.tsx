import React from 'react';
import toast, { Toast } from 'react-hot-toast';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import CloseIcon from '@mui/icons-material/Close';

export type HotToastType = 'success' | 'warn' | 'error';

interface ToastCardProps {
    toastInstance: Toast;
    message: string;
    type: HotToastType;
}

const TOAST_STYLES: Record<
    HotToastType,
    {
        label: string;
        iconBg: string;
        barColor: string;
        icon: React.ReactNode;
    }
> = {
    success: {
        label: 'Success',
        iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
        barColor: 'bg-emerald-500',
        icon: <CheckCircleOutlineIcon sx={{ fontSize: 18 }} />,
    },
    error: {
        label: 'Error',
        iconBg: 'bg-rose-50 text-rose-600 border-rose-200/80',
        barColor: 'bg-rose-500',
        icon: <ErrorOutlineIcon sx={{ fontSize: 18 }} />,
    },
    warn: {
        label: 'Notice',
        iconBg: 'bg-amber-50 text-amber-600 border-amber-200/80',
        barColor: 'bg-amber-500',
        icon: <WarningAmberOutlinedIcon sx={{ fontSize: 18 }} />,
    },
};

const ToastCard: React.FC<ToastCardProps> = ({ toastInstance, message, type }) => {
    const styleConfig = TOAST_STYLES[type] ?? TOAST_STYLES.success;

    return (
        <div
            role="status"
            aria-live="polite"
            className={`pointer-events-auto relative w-full max-w-[360px] overflow-hidden rounded-2xl bg-white border border-slate-200/90 shadow-[0_18px_38px_-10px_rgba(15,23,42,0.22)] transition-all duration-200 ${
                toastInstance.visible
                    ? 'opacity-100 translate-y-0 scale-100'
                    : 'opacity-0 translate-y-3 scale-95'
            }`}
        >
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${styleConfig.barColor}`} />

            <div className="flex items-start gap-3 pl-4 pr-3 py-3.5">
                <div
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${styleConfig.iconBg}`}
                >
                    {styleConfig.icon}
                </div>

                <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {styleConfig.label}
                    </p>
                    <p className="text-xs sm:text-[13px] font-medium text-slate-800 leading-snug mt-0.5 break-words">
                        {message}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => toast.dismiss(toastInstance.id)}
                    aria-label="Dismiss notification"
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
                >
                    <CloseIcon sx={{ fontSize: 15 }} />
                </button>
            </div>
        </div>
    );
};

export default ToastCard;
