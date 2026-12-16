import { Skeleton } from '@mui/material';

const BranchSettingsSkeleton: React.FC = () => {
    return (
        <div className="py-2 space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                <div className="lg:col-span-4 space-y-5">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <Skeleton variant="rectangular" width="100%" height={192} />
                        <div className="p-5 space-y-3">
                            <Skeleton variant="text" width="60%" height={24} />
                            <Skeleton variant="text" width="45%" height={16} />
                            <Skeleton
                                variant="rounded"
                                width="100%"
                                height={38}
                                sx={{ borderRadius: '10px' }}
                            />
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
                        <Skeleton variant="text" width="50%" height={20} />
                        <Skeleton variant="rounded" width="100%" height={6} sx={{ borderRadius: '999px' }} />
                        <Skeleton variant="text" width="100%" height={18} />
                        <Skeleton variant="text" width="85%" height={18} />
                    </div>
                </div>

                <div className="lg:col-span-8 space-y-6">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
                        <Skeleton variant="text" width={200} height={26} />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <Skeleton
                                variant="rounded"
                                width="100%"
                                height={44}
                                sx={{ borderRadius: '12px' }}
                            />
                            <Skeleton
                                variant="rounded"
                                width="100%"
                                height={44}
                                sx={{ borderRadius: '12px' }}
                            />
                            <Skeleton
                                variant="rounded"
                                width="100%"
                                height={44}
                                sx={{ borderRadius: '12px' }}
                            />
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
                        <Skeleton variant="text" width={180} height={26} />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                            <Skeleton
                                variant="rounded"
                                width="100%"
                                height={44}
                                sx={{ borderRadius: '12px' }}
                            />
                            <Skeleton
                                variant="rounded"
                                width="100%"
                                height={44}
                                sx={{ borderRadius: '12px' }}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default BranchSettingsSkeleton;
