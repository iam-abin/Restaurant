import React, { useMemo, useState } from 'react';
import { BarChart } from '@mui/x-charts/BarChart';
import { InputAdornment, Pagination, TextField } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import { IAdminReportResponse, OrderStatus } from '../../types';
import { formatDateWithTime } from '../../utils';
import ChipCustom, { formatInrCurrency, getShortOrderId } from '../chip/OrderChip';
import { useThemeMode } from '../../context/themeContext';

interface IAdminReportChartsAndTablesProps {
    report: IAdminReportResponse;
}

const ORDERS_PER_PAGE = 10;

const AdminReportChartsAndTables: React.FC<IAdminReportChartsAndTablesProps> = ({ report }) => {
    const { isDark } = useThemeMode();
    const [orderSearch, setOrderSearch] = useState<string>('');
    const [orderPage, setOrderPage] = useState<number>(1);

    const chartLabels = useMemo(() => report.timeline.map((p) => p.label), [report.timeline]);
    const chartRevenues = useMemo(() => report.timeline.map((p) => p.revenue), [report.timeline]);
    const chartOrders = useMemo(() => report.timeline.map((p) => p.orders), [report.timeline]);

    const filteredOrders = useMemo(() => {
        const q = orderSearch.trim().toLowerCase();
        if (!q) return report.orders;
        return report.orders.filter(
            (o) =>
                o.orderId.toLowerCase().includes(q) ||
                o.customerName.toLowerCase().includes(q) ||
                o.customerEmail.toLowerCase().includes(q) ||
                o.branchName.toLowerCase().includes(q) ||
                o.status.toLowerCase().includes(q),
        );
    }, [report.orders, orderSearch]);

    const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PER_PAGE));
    const currentOrders = filteredOrders.slice(
        (orderPage - 1) * ORDERS_PER_PAGE,
        orderPage * ORDERS_PER_PAGE,
    );

    const cardClass = isDark
        ? 'bg-slate-900 border-slate-800 text-slate-100'
        : 'bg-white border-slate-200/90 text-slate-900';

    return (
        <div className="space-y-6">
            {/* Revenue & Orders Trend Chart */}
            <section className={`rounded-2xl border shadow-sm p-5 sm:p-6 ${cardClass}`}>
                <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center">
                            <TrendingUpOutlinedIcon fontSize="small" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold">Revenue & Order Activity</h2>
                            <p className="text-xs text-slate-500">
                                {report.rangeLabel} · Grouped by {report.groupBy}
                            </p>
                        </div>
                    </div>
                </div>

                {report.timeline.every((p) => p.revenue === 0 && p.orders === 0) ? (
                    <div className="py-12 text-center text-sm text-slate-500">
                        No paid order revenue recorded during {report.rangeLabel}.
                    </div>
                ) : (
                    <div className="w-full overflow-x-auto">
                        <BarChart
                            height={300}
                            xAxis={[{ scaleType: 'band', data: chartLabels }]}
                            series={[
                                { data: chartRevenues, label: 'Revenue (₹)', color: '#4f46e5' },
                                { data: chartOrders, label: 'Paid Orders', color: '#10b981' },
                            ]}
                            margin={{ top: 20, right: 20, bottom: 40, left: 55 }}
                        />
                    </div>
                )}
            </section>

            {/* Branch Breakdown Table */}
            <section className={`rounded-2xl border shadow-sm overflow-hidden ${cardClass}`}>
                <div className="px-5 py-4 border-b border-slate-200/80 flex items-center gap-2.5">
                    <StorefrontOutlinedIcon fontSize="small" className="text-indigo-500" />
                    <div>
                        <h2 className="text-sm font-bold">Branch Performance Breakdown</h2>
                        <p className="text-xs text-slate-500">
                            {report.branchBreakdown.length} active revenue-generating branches in range
                        </p>
                    </div>
                </div>

                {report.branchBreakdown.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                        No branch orders found for this period.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-5">Branch</th>
                                    <th className="py-3 px-4">Paid Orders</th>
                                    <th className="py-3 px-4">Delivered</th>
                                    <th className="py-3 px-4">Stripe</th>
                                    <th className="py-3 px-4">COD</th>
                                    <th className="py-3 px-5 text-right">Total Revenue</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {report.branchBreakdown.map((b) => (
                                    <tr key={b.restaurantId} className="hover:bg-slate-50/70">
                                        <td className="py-3 px-5 font-semibold">{b.branchName}</td>
                                        <td className="py-3 px-4">{b.ordersCount}</td>
                                        <td className="py-3 px-4">{b.deliveredCount}</td>
                                        <td className="py-3 px-4">{formatInrCurrency(b.stripeRevenue)}</td>
                                        <td className="py-3 px-4">{formatInrCurrency(b.codRevenue)}</td>
                                        <td className="py-3 px-5 text-right font-bold text-indigo-600">
                                            {formatInrCurrency(b.revenue)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* Order Ledger Table */}
            <section className={`rounded-2xl border shadow-sm overflow-hidden ${cardClass}`}>
                <div className="px-5 py-4 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                        <ReceiptLongOutlinedIcon fontSize="small" className="text-emerald-500" />
                        <div>
                            <h2 className="text-sm font-bold">Order Ledger ({filteredOrders.length})</h2>
                            <p className="text-xs text-slate-500">
                                Detailed transactions included in CSV & PDF exports
                            </p>
                        </div>
                    </div>
                    <TextField
                        size="small"
                        placeholder="Filter by order, customer, branch..."
                        value={orderSearch}
                        onChange={(e) => {
                            setOrderSearch(e.target.value);
                            setOrderPage(1);
                        }}
                        sx={{ minWidth: 250 }}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon fontSize="small" className="text-slate-400" />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />
                </div>

                {currentOrders.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                        No orders matched the current filter.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3 px-5">Order</th>
                                    <th className="py-3 px-4">Date & Time</th>
                                    <th className="py-3 px-4">Customer</th>
                                    <th className="py-3 px-4">Branch</th>
                                    <th className="py-3 px-4">Payment</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-5 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {currentOrders.map((order) => (
                                    <tr key={order.orderId} className="hover:bg-slate-50/70">
                                        <td className="py-3 px-5 font-mono text-xs font-bold">
                                            {getShortOrderId(order.orderId)}
                                        </td>
                                        <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                                            {order.createdAt ? formatDateWithTime(order.createdAt) : '—'}
                                        </td>
                                        <td className="py-3 px-4">
                                            <p className="font-semibold text-xs">{order.customerName}</p>
                                            <p className="text-[11px] text-slate-500">
                                                {order.customerEmail}
                                            </p>
                                        </td>
                                        <td className="py-3 px-4 text-xs font-medium">{order.branchName}</td>
                                        <td className="py-3 px-4 text-xs uppercase font-semibold">
                                            {order.paymentMethod} · {order.paymentStatus}
                                        </td>
                                        <td className="py-3 px-4">
                                            <ChipCustom status={order.status as OrderStatus} />
                                        </td>
                                        <td className="py-3 px-5 text-right font-bold">
                                            {formatInrCurrency(order.totalAmount)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {totalOrderPages > 1 && (
                    <div className="px-5 py-3.5 border-t border-slate-100 flex justify-end">
                        <Pagination
                            shape="rounded"
                            color="primary"
                            count={totalOrderPages}
                            page={orderPage}
                            onChange={(_e, next) => setOrderPage(next)}
                        />
                    </div>
                )}
            </section>
        </div>
    );
};

export default AdminReportChartsAndTables;
