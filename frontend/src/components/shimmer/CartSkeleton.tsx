import { Skeleton } from '@mui/material';

const CartSkeleton: React.FC = () => {
    return (
        <div className="py-8 lg:py-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
                <div className="space-y-2">
                    <Skeleton variant="text" width={110} height={18} />
                    <Skeleton variant="text" width={200} height={36} />
                    <Skeleton variant="text" width={260} height={18} />
                </div>
                <Skeleton variant="rounded" width={110} height={36} sx={{ borderRadius: '12px' }} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                <div className="lg:col-span-8 space-y-4">
                    {Array.from({ length: 3 }).map((_, idx) => (
                        <div
                            key={idx}
                            className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                        >
                            <div className="flex items-center gap-4 flex-1 w-full">
                                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden shrink-0">
                                    <Skeleton
                                        variant="rectangular"
                                        width="100%"
                                        height="100%"
                                        sx={{ borderRadius: '16px' }}
                                    />
                                </div>
                                <div className="flex-1 space-y-2">
                                    <Skeleton variant="text" width="55%" height={24} />
                                    <Skeleton variant="text" width="80%" height={16} />
                                    <Skeleton variant="text" width={88} height={22} />
                                </div>
                            </div>
                            <div className="flex items-center gap-3 self-end sm:self-center">
                                <Skeleton
                                    variant="rounded"
                                    width={104}
                                    height={34}
                                    sx={{ borderRadius: '10px' }}
                                />
                                <Skeleton variant="circular" width={32} height={32} />
                            </div>
                        </div>
                    ))}
                </div>

                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 space-y-4">
                    <Skeleton variant="text" width="55%" height={26} />
                    <Skeleton variant="rounded" width="100%" height={68} sx={{ borderRadius: '14px' }} />
                    <div className="space-y-2.5 pt-2 border-t border-slate-100">
                        <div className="flex justify-between">
                            <Skeleton variant="text" width={90} height={18} />
                            <Skeleton variant="text" width={54} height={18} />
                        </div>
                        <div className="flex justify-between">
                            <Skeleton variant="text" width={110} height={18} />
                            <Skeleton variant="text" width={48} height={18} />
                        </div>
                        <div className="flex justify-between pt-2 border-t border-slate-100">
                            <Skeleton variant="text" width={80} height={24} />
                            <Skeleton variant="text" width={68} height={24} />
                        </div>
                    </div>
                    <Skeleton variant="rounded" width="100%" height={44} sx={{ borderRadius: '12px' }} />
                </div>
            </div>
        </div>
    );
};

export default CartSkeleton;
