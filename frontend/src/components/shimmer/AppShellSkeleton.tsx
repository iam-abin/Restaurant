import { Skeleton } from '@mui/material';

const AppShellSkeleton: React.FC = () => {
    return (
        <div className="w-full min-h-screen bg-slate-50 p-6">
            <div className="max-w-7xl mx-auto space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex items-center justify-between">
                    <Skeleton variant="rounded" width={130} height={34} />
                    <div className="flex items-center gap-3">
                        <Skeleton variant="rounded" width={88} height={32} />
                        <Skeleton variant="circular" width={34} height={34} />
                    </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200/90 p-6 space-y-4">
                    <Skeleton variant="text" width={220} height={34} />
                    <Skeleton variant="text" width={360} height={18} />
                    <div className="pt-2 space-y-3">
                        <Skeleton variant="rounded" width="100%" height={72} sx={{ borderRadius: '14px' }} />
                        <Skeleton variant="rounded" width="100%" height={72} sx={{ borderRadius: '14px' }} />
                        <Skeleton variant="rounded" width="100%" height={72} sx={{ borderRadius: '14px' }} />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AppShellSkeleton;
