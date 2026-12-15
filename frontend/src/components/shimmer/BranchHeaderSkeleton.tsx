import { Skeleton } from '@mui/material';

const BranchHeaderSkeleton: React.FC = () => {
    return (
        <section className="rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-3 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <Skeleton variant="rounded" width={140} height={26} sx={{ borderRadius: '999px' }} />
                        <Skeleton variant="rounded" width={120} height={26} sx={{ borderRadius: '999px' }} />
                    </div>
                    <Skeleton variant="text" width="45%" height={44} />
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                        <Skeleton variant="rounded" width={72} height={22} sx={{ borderRadius: '999px' }} />
                        <Skeleton variant="rounded" width={84} height={22} sx={{ borderRadius: '999px' }} />
                        <Skeleton variant="rounded" width={64} height={22} sx={{ borderRadius: '999px' }} />
                    </div>
                </div>
                <Skeleton variant="rounded" width={152} height={44} sx={{ borderRadius: '16px' }} />
            </div>
        </section>
    );
};

export default BranchHeaderSkeleton;
