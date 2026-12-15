import { Button } from '@mui/material';
import ErrorOutlineOutlinedIcon from '@mui/icons-material/ErrorOutlineOutlined';

interface ApiErrorStateProps {
    message?: string | null;
    onRetry?: () => void;
    className?: string;
}

const ApiErrorState: React.FC<ApiErrorStateProps> = ({
    message = 'Unable to load data right now.',
    onRetry,
    className = 'p-10',
}) => {
    return (
        <div className={`text-center flex flex-col items-center justify-center gap-3 ${className}`}>
            <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center">
                <ErrorOutlineOutlinedIcon />
            </div>
            <div>
                <p className="text-sm font-semibold text-slate-900">Something went wrong</p>
                {message && <p className="text-xs text-slate-500 mt-0.5">{message}</p>}
            </div>
            {onRetry && (
                <Button
                    size="small"
                    variant="outlined"
                    onClick={onRetry}
                    sx={{ textTransform: 'none', borderRadius: '8px' }}
                >
                    Retry
                </Button>
            )}
        </div>
    );
};

export default ApiErrorState;
