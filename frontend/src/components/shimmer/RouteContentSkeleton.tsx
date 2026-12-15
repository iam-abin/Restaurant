import { Skeleton } from '@mui/material';

const RouteContentSkeleton: React.FC = () => {
    return (
        <div className="py-6 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-2">
                    <Skeleton variant="text" width={220} height={32} />
                    <Skeleton variant="text" width={320} height={18} />
                </div>
                <Skeleton variant="rounded" width={132} height={38} sx={{ borderRadius: '10px' }} />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-3">
                <Skeleton variant="rounded" width="100%" height={56} sx={{ borderRadius: '12px' }} />
                <Skeleton variant="rounded" width="100%" height={56} sx={{ borderRadius: '12px' }} />
                <Skeleton variant="rounded" width="100%" height={56} sx={{ borderRadius: '12px' }} />
                <Skeleton variant="rounded" width="100%" height={56} sx={{ borderRadius: '12px' }} />
            </div>
        </div>
    );
};

export default RouteContentSkeleton;
