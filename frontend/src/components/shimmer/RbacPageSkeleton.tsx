import { Skeleton } from '@mui/material';
import PermissionMatrixSkeleton from './PermissionMatrixSkeleton';

const RbacPageSkeleton: React.FC = () => {
    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-2 flex flex-col justify-center">
                    <Skeleton variant="text" width="60%" height={28} />
                    <Skeleton variant="text" width="90%" height={18} />
                </div>
                {Array.from({ length: 2 }).map((_, idx) => (
                    <div
                        key={idx}
                        className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-2"
                    >
                        <Skeleton variant="text" width="52%" height={16} />
                        <Skeleton variant="text" width={54} height={32} />
                        <Skeleton variant="text" width="68%" height={16} />
                    </div>
                ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-4 py-3 flex gap-4">
                <Skeleton variant="rounded" width={140} height={30} />
                <Skeleton variant="rounded" width={165} height={30} />
                <Skeleton variant="rounded" width={130} height={30} />
            </div>

            <PermissionMatrixSkeleton />
        </div>
    );
};

export default RbacPageSkeleton;
