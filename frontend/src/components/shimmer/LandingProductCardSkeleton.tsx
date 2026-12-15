import { Skeleton } from '@mui/material';

const LandingProductCardSkeleton: React.FC = () => {
    return (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col">
            <div className="relative h-56 overflow-hidden bg-slate-100">
                <Skeleton variant="rectangular" width="100%" height="100%" />
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                        <Skeleton variant="rounded" width={82} height={22} sx={{ borderRadius: '999px' }} />
                        <Skeleton variant="rounded" width={68} height={22} sx={{ borderRadius: '999px' }} />
                    </div>
                    <Skeleton variant="text" width="75%" height={28} />
                    <Skeleton variant="text" width="100%" height={18} sx={{ mt: 0.75 }} />
                    <Skeleton variant="text" width="92%" height={18} />
                    <Skeleton variant="text" width="55%" height={18} />
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-2">
                        <Skeleton variant="text" width={68} height={28} />
                        <Skeleton variant="text" width={44} height={18} />
                    </div>
                    <Skeleton variant="rounded" width={110} height={34} sx={{ borderRadius: '12px' }} />
                </div>
            </div>
        </div>
    );
};

export default LandingProductCardSkeleton;
