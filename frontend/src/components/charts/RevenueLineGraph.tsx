import { LineChart } from '@mui/x-charts/LineChart';
import { months } from '../../constants';
import { getNextPowerOfTen } from '../../utils';

type RevenueLineGraphProps = {
    monthlyRevenue: number[];
    monthlyOrdersCount: number[];
    labels?: string[];
};

const formatCompactInr = (value: number): string => {
    if (value >= 100000) return `₹${(value / 100000).toFixed(1).replace(/\.0$/, '')}L`;
    if (value >= 1000) return `₹${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    return `₹${value}`;
};

export const RevenueLineGraph: React.FC<RevenueLineGraphProps> = ({
    monthlyRevenue,
    monthlyOrdersCount,
    labels = months,
}) => {
    const xAxisLabels = labels.length > 0 ? labels : months;
    const peakRevenue = Math.max(...monthlyRevenue, 0);
    const maxYAxis = Math.max(getNextPowerOfTen(peakRevenue), 100);

    return (
        <div className="w-full">
            <LineChart
                height={340}
                margin={{ top: 20, right: 20, bottom: 32, left: 56 }}
                grid={{ horizontal: true }}
                series={[
                    {
                        id: 'revenue-series',
                        data: monthlyRevenue,
                        label: 'Revenue',
                        color: '#059669',
                        curve: 'monotoneX',
                        area: true,
                        showMark: true,
                        valueFormatter: (value, { dataIndex }) => {
                            const amount = value ?? 0;
                            const orders = monthlyOrdersCount[dataIndex] ?? 0;
                            return `₹${amount.toLocaleString('en-IN')} (${orders} ${orders === 1 ? 'order' : 'orders'})`;
                        },
                    },
                ]}
                xAxis={[
                    {
                        scaleType: 'point',
                        data: xAxisLabels,
                        disableLine: true,
                        disableTicks: true,
                        tickLabelStyle: {
                            fill: '#64748b',
                            fontSize: 11,
                            fontWeight: 600,
                        },
                    },
                ]}
                yAxis={[
                    {
                        min: 0,
                        max: maxYAxis,
                        disableLine: true,
                        disableTicks: true,
                        valueFormatter: (val: number) => formatCompactInr(val),
                        tickLabelStyle: {
                            fill: '#64748b',
                            fontSize: 11,
                            fontWeight: 600,
                        },
                    },
                ]}
                slotProps={{
                    legend: { hidden: true },
                }}
                sx={{
                    '& .MuiChartsGrid-line': {
                        stroke: '#e2e8f0',
                        strokeDasharray: '4 4',
                    },
                    '& .MuiLineElement-root': {
                        strokeWidth: 3,
                    },
                    '& .MuiAreaElement-root': {
                        fill: 'url(#revenueAreaGradient)',
                    },
                    '& .MuiMarkElement-root': {
                        strokeWidth: 2,
                        r: 4,
                        fill: '#ffffff',
                    },
                }}
            >
                <defs>
                    <linearGradient id="revenueAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                        <stop offset="75%" stopColor="#10b981" stopOpacity={0.08} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                </defs>
            </LineChart>
        </div>
    );
};

export default RevenueLineGraph;
