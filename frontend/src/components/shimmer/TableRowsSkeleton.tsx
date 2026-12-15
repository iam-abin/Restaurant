import { Skeleton } from '@mui/material';

interface TableRowsSkeletonProps {
    rows?: number;
    columns?: number;
    hasAvatar?: boolean;
    compact?: boolean;
}

const TableRowsSkeleton: React.FC<TableRowsSkeletonProps> = ({
    rows = 6,
    columns = 4,
    hasAvatar = true,
    compact = false,
}) => {
    const extraCols = Math.max(columns - 2, 1);
    const headerPadding = compact ? 'px-4 py-3' : 'px-5 py-3.5';
    const rowPadding = compact ? 'px-4 py-3' : 'px-5 py-4';
    const avatarSize = compact ? 34 : 40;

    return (
        <div className="divide-y divide-slate-100">
            <div className={`${headerPadding} bg-slate-50 flex items-center justify-between gap-4`}>
                {Array.from({ length: columns }).map((_, idx) => (
                    <Skeleton key={idx} variant="text" width={idx === 0 ? 110 : 72} height={16} />
                ))}
            </div>
            {Array.from({ length: rows }).map((_, rowIdx) => (
                <div key={rowIdx} className={`${rowPadding} flex items-center justify-between gap-4`}>
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                        {hasAvatar && (
                            <Skeleton
                                variant="rounded"
                                width={avatarSize}
                                height={avatarSize}
                                sx={{ borderRadius: '10px' }}
                            />
                        )}
                        <div className="space-y-1 flex-1 max-w-[190px]">
                            <Skeleton variant="text" width="85%" height={compact ? 18 : 20} />
                            <Skeleton variant="text" width="60%" height={14} />
                        </div>
                    </div>
                    {Array.from({ length: extraCols }).map((_, colIdx) => (
                        <div key={colIdx} className="hidden sm:block flex-1 max-w-[125px]">
                            <Skeleton variant="text" width="75%" height={18} />
                        </div>
                    ))}
                    <Skeleton
                        variant="rounded"
                        width={compact ? 68 : 82}
                        height={compact ? 26 : 30}
                        sx={{ borderRadius: '8px' }}
                    />
                </div>
            ))}
        </div>
    );
};

export default TableRowsSkeleton;
