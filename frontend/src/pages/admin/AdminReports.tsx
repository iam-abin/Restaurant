import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, CircularProgress, FormControl, InputLabel, MenuItem, Select } from '@mui/material';
import AssessmentOutlinedIcon from '@mui/icons-material/AssessmentOutlined';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import TableViewOutlinedIcon from '@mui/icons-material/TableViewOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import { getAdminReportApi } from '../../api/apiMethods/dashboard';
import { IAdminReportQuery, IAdminReportResponse, ReportPeriod } from '../../types';
import { hotToastMessage } from '../../utils';
import { downloadAdminReportCsv, downloadAdminReportPdf } from '../../utils/adminReportExport';
import { formatInrCurrency } from '../../components/chip/OrderChip';
import AdminReportChartsAndTables from '../../components/admin/AdminReportChartsAndTables';
import ApiErrorState from '../../components/common/ApiErrorState';
import ModernCalendarPicker from '../../components/common/ModernCalendarPicker';
import { useThemeMode } from '../../context/themeContext';

const PERIOD_TABS: { key: ReportPeriod; label: string }[] = [
    { key: 'today', label: 'Today' },
    { key: 'week', label: 'This Week' },
    { key: 'month', label: 'This Month' },
    { key: 'year', label: 'This Year' },
    { key: 'custom', label: 'Custom Dates' },
];

const toLocalYmd = (d: Date): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const AdminReports: React.FC = () => {
    const { isDark } = useThemeMode();
    const currentYear = new Date().getFullYear();
    const todayYmd = useMemo(() => toLocalYmd(new Date()), []);
    const monthStartYmd = useMemo(() => {
        const now = new Date();
        const firstOfMonth = toLocalYmd(new Date(now.getFullYear(), now.getMonth(), 1));
        return firstOfMonth < todayYmd
            ? firstOfMonth
            : toLocalYmd(new Date(now.getTime() - 24 * 60 * 60 * 1000));
    }, [todayYmd]);

    const [period, setPeriod] = useState<ReportPeriod>('today');
    const [selectedYear, setSelectedYear] = useState<number>(currentYear);
    const [customStart, setCustomStart] = useState<string>(monthStartYmd);
    const [customEnd, setCustomEnd] = useState<string>(todayYmd);
    const [appliedCustom, setAppliedCustom] = useState<{ start: string; end: string }>({
        start: monthStartYmd,
        end: todayYmd,
    });

    const [report, setReport] = useState<IAdminReportResponse | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [exportingKey, setExportingKey] = useState<string | null>(null);

    const tzOffsetMinutes = useMemo(() => new Date().getTimezoneOffset(), []);

    const activeQuery = useMemo<IAdminReportQuery>(() => {
        if (period === 'year') {
            return { period: 'year', year: selectedYear, tzOffsetMinutes };
        }
        if (period === 'custom') {
            return {
                period: 'custom',
                startDate: appliedCustom.start,
                endDate: appliedCustom.end,
                tzOffsetMinutes,
            };
        }
        return { period, tzOffsetMinutes };
    }, [period, selectedYear, appliedCustom, tzOffsetMinutes]);

    const loadReport = useCallback(async (query: IAdminReportQuery) => {
        setIsLoading(true);
        setError(null);
        try {
            const res = await getAdminReportApi(query);
            setReport(res.data ?? null);
        } catch (err: unknown) {
            setError((err as Error).message || 'Failed to load analytics report');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadReport(activeQuery);
    }, [loadReport, activeQuery]);

    const availableYears = useMemo(() => {
        const minY = report?.minMaxYears?.minYear ?? currentYear;
        const maxY = Math.max(report?.minMaxYears?.maxYear ?? currentYear, currentYear);
        const start = Math.min(minY, currentYear - 2);
        return Array.from({ length: maxY - start + 1 }, (_, idx) => maxY - idx);
    }, [report?.minMaxYears, currentYear]);

    const handleApplyCustomRange = (startArg = customStart, endArg = customEnd): void => {
        if (!startArg || !endArg) {
            hotToastMessage('Please select both From and To dates', 'error');
            return;
        }
        if (startArg > endArg) {
            hotToastMessage('End date must be on or after start date', 'error');
            return;
        }
        setAppliedCustom({ start: startArg, end: endArg });
        setPeriod('custom');
    };

    const runExport = async (
        format: 'csv' | 'pdf',
        query: IAdminReportQuery,
        key: string,
        fileBaseName?: string,
    ): Promise<void> => {
        setExportingKey(key);
        try {
            const isSameQuery =
                report &&
                query.period === activeQuery.period &&
                query.year === activeQuery.year &&
                query.startDate === activeQuery.startDate &&
                query.endDate === activeQuery.endDate;
            const targetReport = isSameQuery ? report : (await getAdminReportApi(query)).data;
            if (!targetReport) {
                throw new Error('No report data returned for export');
            }
            if (format === 'csv') {
                downloadAdminReportCsv(targetReport, fileBaseName);
            } else {
                downloadAdminReportPdf(targetReport, fileBaseName);
            }
            hotToastMessage(`${format.toUpperCase()} report downloaded`, 'success');
        } catch (err: unknown) {
            hotToastMessage((err as Error).message || `Failed to export ${format.toUpperCase()}`, 'error');
        } finally {
            setExportingKey(null);
        }
    };

    const handleCustomExport = (format: 'csv' | 'pdf'): void => {
        if (!customStart || !customEnd) {
            hotToastMessage('Select From and To dates before downloading custom report', 'error');
            return;
        }
        if (customStart > customEnd) {
            hotToastMessage('End date must be on or after start date', 'error');
            return;
        }
        void runExport(
            format,
            { period: 'custom', startDate: customStart, endDate: customEnd, tzOffsetMinutes },
            `custom-${format}`,
            `restro_report_${customStart}_to_${customEnd}`,
        );
    };

    const cardSurface = isDark
        ? 'bg-slate-900 border-slate-800 text-slate-100'
        : 'bg-white border-slate-200/90 text-slate-900';

    const kpiCards = report
        ? [
              {
                  label: 'Total Revenue',
                  value: formatInrCurrency(report.summary.totalRevenue),
                  sub: `Avg order ${formatInrCurrency(report.summary.averageOrderValue)}`,
                  accent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
              },
              {
                  label: 'Paid Orders',
                  value: String(report.summary.totalOrders),
                  sub: `${report.summary.deliveredOrders} delivered · ${report.summary.cancelledOrFailedOrders} inactive`,
                  accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
              },
              {
                  label: 'Online (Stripe)',
                  value: formatInrCurrency(report.summary.stripeRevenue),
                  sub: `${report.summary.stripeOrders} online orders`,
                  accent: 'bg-sky-50 text-sky-700 border-sky-200',
              },
              {
                  label: 'Cash Payments',
                  value: formatInrCurrency(report.summary.codRevenue),
                  sub: `${report.summary.codOrders} cash orders`,
                  accent: 'bg-amber-50 text-amber-800 border-amber-200',
              },
              {
                  label: 'New Customers',
                  value: String(report.summary.newCustomers),
                  sub: 'Registered in range',
                  accent: 'bg-violet-50 text-violet-700 border-violet-200',
              },
              {
                  label: 'New Branches',
                  value: String(report.summary.newBranches),
                  sub: 'Onboarded in range',
                  accent: 'bg-teal-50 text-teal-700 border-teal-200',
              },
          ]
        : [];

    return (
        <div className="space-y-6 py-2">
            {/* Period Selector & Current View Export Bar */}
            <section className={`rounded-2xl border shadow-sm p-5 sm:p-6 space-y-5 ${cardSurface}`}>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center shrink-0">
                            <AssessmentOutlinedIcon />
                        </div>
                        <div>
                            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                                Platform Performance Reports
                            </h1>
                            <p className="text-xs sm:text-sm text-slate-500">
                                {report
                                    ? `Showing: ${report.rangeLabel}`
                                    : 'Inspect sales, growth, and export statements'}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<RefreshOutlinedIcon fontSize="small" />}
                            onClick={() => void loadReport(activeQuery)}
                            disabled={isLoading}
                            sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600 }}
                        >
                            Refresh
                        </Button>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={
                                exportingKey === 'active-csv' ? (
                                    <CircularProgress size={14} />
                                ) : (
                                    <TableViewOutlinedIcon fontSize="small" />
                                )
                            }
                            disabled={!report || isLoading || exportingKey !== null}
                            onClick={() => void runExport('csv', activeQuery, 'active-csv')}
                            sx={{ textTransform: 'none', borderRadius: '10px', fontWeight: 600 }}
                        >
                            Export CSV
                        </Button>
                        <Button
                            size="small"
                            variant="contained"
                            startIcon={
                                exportingKey === 'active-pdf' ? (
                                    <CircularProgress size={14} color="inherit" />
                                ) : (
                                    <PictureAsPdfOutlinedIcon fontSize="small" />
                                )
                            }
                            disabled={!report || isLoading || exportingKey !== null}
                            onClick={() => void runExport('pdf', activeQuery, 'active-pdf')}
                            sx={{
                                textTransform: 'none',
                                borderRadius: '10px',
                                fontWeight: 600,
                                backgroundColor: '#4f46e5',
                                '&:hover': { backgroundColor: '#4338ca' },
                            }}
                        >
                            Export PDF
                        </Button>
                    </div>
                </div>

                {/* Quick Timeframe Tabs */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    {PERIOD_TABS.map((tab) => {
                        const active = period === tab.key;
                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setPeriod(tab.key)}
                                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                                    active
                                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                        : isDark
                                          ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* Dedicated Year-Wise & Custom Date-Wise Export Controls */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 pt-3 border-t border-slate-200/70">
                    {/* Year-wise selector & download */}
                    <div className="rounded-xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <FormControl size="small" sx={{ minWidth: 120 }}>
                                <InputLabel id="report-year-label">Year</InputLabel>
                                <Select
                                    labelId="report-year-label"
                                    value={selectedYear}
                                    label="Year"
                                    onChange={(e) => {
                                        const yr = Number(e.target.value);
                                        setSelectedYear(yr);
                                        setPeriod('year');
                                    }}
                                >
                                    {availableYears.map((yr) => (
                                        <MenuItem key={yr} value={yr}>
                                            {yr}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                            <div>
                                <p className="text-xs font-bold">Year-wise Report</p>
                                <p className="text-[11px] text-slate-500">
                                    Full {selectedYear} annual ledger
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<DownloadOutlinedIcon fontSize="small" />}
                                disabled={exportingKey !== null}
                                onClick={() =>
                                    void runExport(
                                        'csv',
                                        { period: 'year', year: selectedYear, tzOffsetMinutes },
                                        'year-csv',
                                        `restro_report_year_${selectedYear}`,
                                    )
                                }
                                sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600 }}
                            >
                                Year CSV
                            </Button>
                            <Button
                                size="small"
                                variant="outlined"
                                color="secondary"
                                startIcon={<PictureAsPdfOutlinedIcon fontSize="small" />}
                                disabled={exportingKey !== null}
                                onClick={() =>
                                    void runExport(
                                        'pdf',
                                        { period: 'year', year: selectedYear, tzOffsetMinutes },
                                        'year-pdf',
                                        `restro_report_year_${selectedYear}`,
                                    )
                                }
                                sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600 }}
                            >
                                Year PDF
                            </Button>
                        </div>
                    </div>

                    {/* Custom date-wise selector & download */}
                    <div className="rounded-xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <ModernCalendarPicker
                                mode="range"
                                startDate={customStart}
                                endDate={customEnd}
                                maxDate={todayYmd}
                                onRangeChange={(start, end) => {
                                    setCustomStart(start);
                                    setCustomEnd(end);
                                }}
                                onApply={(start, end) => {
                                    setCustomStart(start);
                                    setCustomEnd(end);
                                    handleApplyCustomRange(start, end);
                                }}
                            />
                            <Button
                                size="small"
                                variant="contained"
                                onClick={() => handleApplyCustomRange()}
                                sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600 }}
                            >
                                Apply
                            </Button>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<DownloadOutlinedIcon fontSize="small" />}
                                disabled={exportingKey !== null}
                                onClick={() => handleCustomExport('csv')}
                                sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600 }}
                            >
                                Custom CSV
                            </Button>
                            <Button
                                size="small"
                                variant="outlined"
                                color="secondary"
                                startIcon={<PictureAsPdfOutlinedIcon fontSize="small" />}
                                disabled={exportingKey !== null}
                                onClick={() => handleCustomExport('pdf')}
                                sx={{ textTransform: 'none', borderRadius: '8px', fontWeight: 600 }}
                            >
                                Custom PDF
                            </Button>
                        </div>
                    </div>
                </div>
            </section>

            {isLoading ? (
                <div
                    className={`rounded-2xl border p-12 flex items-center justify-center gap-3 ${cardSurface}`}
                >
                    <CircularProgress size={24} />
                    <span className="text-sm font-medium text-slate-500">Generating report...</span>
                </div>
            ) : error ? (
                <ApiErrorState message={error} onRetry={() => void loadReport(activeQuery)} />
            ) : report ? (
                <>
                    {/* 6 KPI Summary Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
                        {kpiCards.map((card) => (
                            <div
                                key={card.label}
                                className={`rounded-2xl border p-4 shadow-sm ${cardSurface}`}
                            >
                                <span
                                    className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${card.accent}`}
                                >
                                    {card.label}
                                </span>
                                <p className="text-xl font-extrabold mt-2">{card.value}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">{card.sub}</p>
                            </div>
                        ))}
                    </div>

                    <AdminReportChartsAndTables report={report} />
                </>
            ) : null}
        </div>
    );
};

export default AdminReports;
