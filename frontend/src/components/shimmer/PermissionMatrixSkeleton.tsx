import { Skeleton } from '@mui/material';

const PermissionMatrixSkeleton: React.FC = () => {
    return (
        <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2">
                    <Skeleton variant="text" width={220} height={26} />
                    <Skeleton variant="text" width={280} height={18} />
                </div>
                <div className="flex flex-wrap gap-2">
                    <Skeleton variant="rounded" width={104} height={26} sx={{ borderRadius: '999px' }} />
                    <Skeleton variant="rounded" width={96} height={26} sx={{ borderRadius: '999px' }} />
                    <Skeleton variant="rounded" width={100} height={26} sx={{ borderRadius: '999px' }} />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                        key={idx}
                        className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-3"
                    >
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <Skeleton variant="text" width="38%" height={20} />
                            <Skeleton variant="text" width={48} height={16} />
                        </div>
                        {Array.from({ length: 4 }).map((__, rowIdx) => (
                            <div key={rowIdx} className="flex items-center justify-between gap-4 py-1.5">
                                <div className="space-y-1 flex-1">
                                    <Skeleton variant="text" width="52%" height={18} />
                                    <Skeleton variant="text" width="78%" height={14} />
                                </div>
                                <Skeleton
                                    variant="rounded"
                                    width={44}
                                    height={24}
                                    sx={{ borderRadius: '999px' }}
                                />
                            </div>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default PermissionMatrixSkeleton;
