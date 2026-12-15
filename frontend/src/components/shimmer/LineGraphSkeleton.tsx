import { Skeleton } from '@mui/material';

const LineGraphSkeleton: React.FC = () => {
    return (
        <div className="h-[420px] w-full flex flex-col justify-between gap-4 py-4 px-2">
            <div className="flex justify-center gap-6">
                <Skeleton variant="rounded" width={110} height={20} />
                <Skeleton variant="rounded" width={110} height={20} />
            </div>
            <Skeleton variant="rounded" width="100%" height={310} sx={{ borderRadius: '14px' }} />
            <div className="flex justify-between gap-3 px-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                    <Skeleton key={idx} variant="text" width={44} height={18} />
                ))}
            </div>
        </div>
    );
};

export default LineGraphSkeleton;
