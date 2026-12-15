import { Skeleton } from '@mui/material';

const MenuCardSkeleton: React.FC = () => {
    return (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
            <div className="relative h-52 bg-slate-100">
                <Skeleton variant="rectangular" width="100%" height="100%" />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                    <div className="mb-2">
                        <Skeleton variant="rounded" width={96} height={20} sx={{ borderRadius: '999px' }} />
                    </div>
                    <Skeleton variant="text" width="72%" height={28} />
                    <Skeleton variant="text" width="100%" height={18} sx={{ mt: 0.75 }} />
                    <Skeleton variant="text" width="60%" height={18} />
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div className="space-y-1">
                        <Skeleton variant="text" width={72} height={28} />
                        <Skeleton variant="text" width={54} height={14} />
                    </div>
                    <Skeleton variant="rounded" width={114} height={38} sx={{ borderRadius: '12px' }} />
                </div>
            </div>
        </div>
    );
};

export default MenuCardSkeleton;
