import { PieChart } from '@mui/x-charts/PieChart';
import DonutLargeOutlinedIcon from '@mui/icons-material/DonutLargeOutlined';

import { OrderStatusWithCounts } from '../../types';

type PieChartGraphProps = {
    statusCounts: OrderStatusWithCounts[];
    isLoading?: boolean;
};

const STATUS_META: Record<string, { label: string; color: string; pillBg: string }> = {
    confirmed: {
        label: 'Confirmed',
        color: '#6366f1',
        pillBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    preparing: {
        label: 'Preparing',
        color: '#f59e0b',
        pillBg: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    outfordelivery: {
        label: 'Out for Delivery',
        color: '#0ea5e9',
        pillBg: 'bg-sky-50 text-sky-700 border-sky-200',
    },
    delivered: {
        label: 'Delivered',
        color: '#10b981',
        pillBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    pending: {
        label: 'Pending',
        color: '#94a3b8',
        pillBg: 'bg-slate-100 text-slate-600 border-slate-200',
    },
};

const PieChartGraph: React.FC<PieChartGraphProps> = ({ statusCounts, isLoading = false }) => {
    const normalizedItems = statusCounts
        .filter((item) => item.status !== 'pending' || item.count > 0)
        .map((item) => {
            const meta = STATUS_META[item.status.toLowerCase()] ?? {
                label: item.status,
                color: '#64748b',
                pillBg: 'bg-slate-100 text-slate-700 border-slate-200',
            };
            return {
                id: item.status,
                label: meta.label,
                value: item.count,
                color: meta.color,
                pillBg: meta.pillBg,
            };
        });

    const totalOrders = normalizedItems.reduce((sum, item) => sum + item.value, 0);
    const chartData = normalizedItems.filter((item) => item.value > 0);

    if (isLoading && statusCounts.length === 0) {
        return (
            <div className="py-12 flex flex-col sm:flex-row items-center justify-center gap-8">
                <div className="w-56 h-56 rounded-full border-[28px] border-slate-200/80 animate-pulse" />
                <div className="space-y-3 w-full max-w-xs">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                    ))}
                </div>
            </div>
        );
    }

    if (totalOrders === 0) {
        return (
            <div className="py-12 text-center space-y-2.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center mx-auto">
                    <DonutLargeOutlinedIcon />
                </div>
                <p className="text-sm font-bold text-slate-800">No paid orders yet</p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Once customers complete checkout at this branch, live order status distribution will
                    appear here.
                </p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Doughnut Chart with Centered Total */}
            <div className="lg:col-span-6 relative flex items-center justify-center">
                <div className="w-full max-w-[300px] h-[280px] relative flex items-center justify-center">
                    <PieChart
                        width={290}
                        height={280}
                        margin={{ top: 10, right: 10, bottom: 10, left: 10 }}
                        series={[
                            {
                                data: chartData,
                                innerRadius: 72,
                                outerRadius: 112,
                                paddingAngle: 3,
                                cornerRadius: 6,
                                highlightScope: { highlight: 'item', fade: 'global' },
                                faded: { innerRadius: 68, additionalRadius: -4, color: '#cbd5e1' },
                                arcLabel: (item) => {
                                    const pct = Math.round((item.value / totalOrders) * 100);
                                    return `${pct}%`;
                                },
                                arcLabelMinAngle: 26,
                                valueFormatter: (item) => {
                                    const pct = Math.round((item.value / totalOrders) * 100);
                                    return `${item.value} ${item.value === 1 ? 'order' : 'orders'} (${pct}%)`;
                                },
                            },
                        ]}
                        slotProps={{
                            legend: { hidden: true },
                        }}
                        sx={{
                            '& .MuiPieArcLabel-root': {
                                fill: '#ffffff',
                                fontSize: '11px',
                                fontWeight: 700,
                            },
                        }}
                    />

                    {/* Center Summary Overlay */}
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-3xl font-black text-slate-900 tabular-nums leading-none">
                            {totalOrders}
                        </span>
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mt-1">
                            Total Orders
                        </span>
                    </div>
                </div>
            </div>

            {/* Status Breakdown List */}
            <div className="lg:col-span-6 space-y-3">
                {normalizedItems.map((item) => {
                    const pct = totalOrders > 0 ? Math.round((item.value / totalOrders) * 100) : 0;
                    return (
                        <div
                            key={item.id}
                            className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3 space-y-2"
                        >
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <span
                                        className="w-3 h-3 rounded-full shrink-0"
                                        style={{ backgroundColor: item.color }}
                                    />
                                    <span className="text-sm font-semibold text-slate-800 truncate">
                                        {item.label}
                                    </span>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-sm font-bold text-slate-900 tabular-nums">
                                        {item.value}
                                    </span>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums ${item.pillBg}`}
                                    >
                                        {pct}%
                                    </span>
                                </div>
                            </div>

                            <div className="w-full h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                                <div
                                    className="h-full rounded-full transition-all duration-500"
                                    style={{
                                        width: `${pct}%`,
                                        backgroundColor: item.color,
                                    }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default PieChartGraph;
