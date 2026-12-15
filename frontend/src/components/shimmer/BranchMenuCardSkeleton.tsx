import { Skeleton } from '@mui/material';

const BranchMenuCardSkeleton: React.FC = () => {
    return (
        <div className="w-full md:w-10/12 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4">
                <div className="flex flex-col sm:flex-row gap-4 flex-1 min-w-0">
                    <div className="w-full sm:w-44 h-36 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                        <Skeleton
                            variant="rectangular"
                            width="100%"
                            height="100%"
                            sx={{ borderRadius: '12px' }}
                        />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <Skeleton variant="text" width="42%" height={28} />
                            <Skeleton
                                variant="rounded"
                                width={76}
                                height={22}
                                sx={{ borderRadius: '999px' }}
                            />
                            <Skeleton
                                variant="rounded"
                                width={64}
                                height={22}
                                sx={{ borderRadius: '999px' }}
                            />
                        </div>
                        <Skeleton variant="text" width="90%" height={18} />
                        <Skeleton variant="text" width="65%" height={18} />
                        <div className="pt-1 flex items-baseline gap-2">
                            <Skeleton variant="text" width={68} height={24} />
                            <Skeleton variant="text" width={42} height={16} />
                        </div>
                    </div>
                </div>
                <div className="flex sm:flex-row md:flex-col items-center gap-2 shrink-0">
                    <Skeleton variant="rounded" width={88} height={34} sx={{ borderRadius: '999px' }} />
                </div>
            </div>
        </div>
    );
};

export default BranchMenuCardSkeleton;
