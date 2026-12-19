import { BarChart } from '@mui/x-charts/BarChart';
import { months } from '../../constants';
import { getNextPowerOfTen } from '../../utils';

type CustomerBarGraphProps = {
    monthlyCustomers: number[];
    monthlyRestaurants?: number[];
    showBranchesComparison?: boolean;
    labels?: string[];
};

export const CustomerBarGraph: React.FC<CustomerBarGraphProps> = ({
    monthlyCustomers,
    monthlyRestaurants = [],
    showBranchesComparison = false,
    labels = months,
}) => {
    const xAxisLabels = labels.length > 0 ? labels : months;
    const peakCustomers = Math.max(...monthlyCustomers, 0);
    const peakBranches = showBranchesComparison ? Math.max(...monthlyRestaurants, 0) : 0;
    const maxYAxis = Math.max(getNextPowerOfTen(Math.max(peakCustomers, peakBranches)), 10);

    const series = [
        {
            id: 'customers-bar',
            data: monthlyCustomers,
            label: 'New Customers',
            color: '#4f46e5',
            valueFormatter: (value: number | null) =>
                `${value ?? 0} ${value === 1 ? 'customer' : 'customers'}`,
        },
        ...(showBranchesComparison
            ? [
                  {
                      id: 'branches-bar',
                      data: monthlyRestaurants,
                      label: 'New Branches',
                      color: '#0ea5e9',
                      valueFormatter: (value: number | null) =>
                          `${value ?? 0} ${value === 1 ? 'branch' : 'branches'}`,
                  },
              ]
            : []),
    ];

    return (
        <div className="w-full">
            <BarChart
                height={340}
                margin={{ top: 20, right: 20, bottom: 32, left: 42 }}
                grid={{ horizontal: true }}
                borderRadius={8}
                series={series}
                xAxis={[
                    {
                        scaleType: 'band',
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
                        tickLabelStyle: {
                            fill: '#64748b',
                            fontSize: 11,
                            fontWeight: 600,
                        },
                    },
                ]}
                slotProps={{
                    legend: {
                        hidden: !showBranchesComparison,
                        position: { vertical: 'top', horizontal: 'right' },
                        itemMarkWidth: 10,
                        itemMarkHeight: 10,
                        labelStyle: { fontSize: 12, fontWeight: 600, fill: '#334155' },
                    },
                }}
                sx={{
                    '& .MuiChartsGrid-line': {
                        stroke: '#e2e8f0',
                        strokeDasharray: '4 4',
                    },
                    '& .MuiBarElement-series-customers-bar': {
                        fill: 'url(#customerBarGradient)',
                    },
                }}
            >
                <defs>
                    <linearGradient id="customerBarGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6366f1" stopOpacity={1} />
                        <stop offset="100%" stopColor="#4338ca" stopOpacity={0.85} />
                    </linearGradient>
                </defs>
            </BarChart>
        </div>
    );
};

export default CustomerBarGraph;
