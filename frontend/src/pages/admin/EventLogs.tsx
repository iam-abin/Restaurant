import React, { useCallback, useEffect, useState } from 'react';
import { Pagination } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';

import { getEventLogsApi } from '../../api/apiMethods';
import { IEventLogItem, IEventLogsResponse } from '../../types';
import StatSummaryCard from '../../components/cards/StatSummaryCard';
import TableRowsSkeleton from '../../components/shimmer/TableRowsSkeleton';

const ROLE_OPTIONS = [
    { value: '', label: 'All Company Roles' },
    { value: 'superAdmin', label: 'Super Admin' },
    { value: 'admin', label: 'Admin' },
    { value: 'branchAdmin', label: 'Branch Admin' },
    { value: 'branchExecutive', label: 'Branch Executive' },
];

const OUTCOME_OPTIONS = [
    { value: '', label: 'All Outcomes' },
    { value: 'success', label: 'Success' },
    { value: 'failure', label: 'Failure' },
];

const ROLE_BADGE_CLASS: Record<string, string> = {
    superAdmin: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    admin: 'bg-sky-50 text-sky-700 border-sky-200',
    branchAdmin: 'bg-amber-50 text-amber-800 border-amber-200',
    branchExecutive: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const EventLogs: React.FC = () => {
    const [logs, setLogs] = useState<IEventLogItem[]>([]);
    const [summary, setSummary] = useState<IEventLogsResponse['summary']>({
        totalEvents: 0,
        successCount: 0,
        failureCount: 0,
    });
    const [totalPages, setTotalPages] = useState<number>(1);
    const [page, setPage] = useState<number>(1);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [userRole, setUserRole] = useState<string>('');
    const [outcome, setOutcome] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [expandedId, setExpandedId] = useState<string | null>(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchLogs = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const res = await getEventLogsApi({
                page,
                limit: 12,
                search: debouncedSearch || undefined,
                userRole: userRole || undefined,
                outcome: outcome || undefined,
            });
            if (res.data) {
                setLogs(res.data.eventLogs ?? []);
                setSummary(
                    res.data.summary ?? {
                        totalEvents: res.data.totalCount ?? 0,
                        successCount: 0,
                        failureCount: 0,
                    },
                );
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
            }
        } catch (error: unknown) {
            const message = (error as Error).message || 'Failed to load event logs';
            setLoadError(message);
            setLogs([]);
            setSummary({ totalEvents: 0, successCount: 0, failureCount: 0 });
        } finally {
            setIsLoading(false);
        }
    }, [page, debouncedSearch, userRole, outcome]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    return (
        <div className="space-y-6">
            {/* Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <StatSummaryCard
                    title="Logged Company Events"
                    value={summary.totalEvents}
                    subtitle="Last 7 days retention (auto-purged after 7d)"
                    isLoading={isLoading}
                    error={loadError}
                />
                <StatSummaryCard
                    title="Succeeded"
                    value={summary.successCount}
                    valueClassName="text-emerald-600"
                    isLoading={isLoading}
                    error={loadError}
                />
                <StatSummaryCard
                    title="Failed"
                    value={summary.failureCount}
                    valueClassName="text-rose-600"
                    isLoading={isLoading}
                    error={loadError}
                />
            </div>

            {/* Filters */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                    <SearchIcon className="absolute left-3 top-2.5 text-slate-400" fontSize="small" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by user name, email, action type, or path..."
                        className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl focus:outline-none focus:border-indigo-500"
                    />
                </div>

                <select
                    value={userRole}
                    onChange={(e) => {
                        setUserRole(e.target.value);
                        setPage(1);
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-indigo-500"
                >
                    {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                            {opt.label}
                        </option>
                    ))}
                </select>

                <select
                    value={outcome}
                    onChange={(e) => {
                        setOutcome(e.target.value);
                        setPage(1);
                    }}
                    className="px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-indigo-500"
                >
                    {OUTCOME_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                            {opt.label}
                        </option>
                    ))}
                </select>

                <button
                    type="button"
                    onClick={fetchLogs}
                    disabled={isLoading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-indigo-600 transition-colors disabled:opacity-60"
                >
                    <RefreshOutlinedIcon sx={{ fontSize: 16 }} />
                    Refresh
                </button>
            </div>

            {/* Event Log Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                {isLoading ? (
                    <TableRowsSkeleton rows={6} columns={5} hasAvatar={false} />
                ) : logs.length === 0 ? (
                    <div className="py-16 text-center px-4">
                        <HistoryOutlinedIcon className="text-slate-300 mb-2" sx={{ fontSize: 44 }} />
                        <p className="text-sm font-bold text-slate-800">No company event logs recorded yet</p>
                        <p className="text-xs text-slate-500 mt-1">
                            Company user logins and mutating actions appear here automatically.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-200 text-left">
                            <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="px-4 py-3">Timestamp</th>
                                    <th className="px-4 py-3">Company User</th>
                                    <th className="px-4 py-3">Action Type</th>
                                    <th className="px-4 py-3">Endpoint &amp; Details</th>
                                    <th className="px-4 py-3">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {logs.map((log) => {
                                    const isExpanded = expandedId === log._id;
                                    const impersonatedActor =
                                        log.metadata &&
                                        typeof log.metadata === 'object' &&
                                        'impersonatedBy' in log.metadata &&
                                        log.metadata.impersonatedBy &&
                                        typeof log.metadata.impersonatedBy === 'object'
                                            ? (log.metadata.impersonatedBy as {
                                                  userName?: string;
                                                  userEmail?: string;
                                                  userId?: string;
                                              })
                                            : null;
                                    return (
                                        <React.Fragment key={log._id}>
                                            <tr className="hover:bg-slate-50/70">
                                                <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                                                    {new Date(log.createdAt).toLocaleString()}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="font-bold text-slate-900">
                                                        {log.userName}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500">
                                                        {log.userEmail || log.userId}
                                                    </div>
                                                    <span
                                                        className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                                            ROLE_BADGE_CLASS[log.userRole] ||
                                                            'bg-slate-100 text-slate-700 border-slate-200'
                                                        }`}
                                                    >
                                                        {log.userRole}
                                                    </span>
                                                    {impersonatedActor && (
                                                        <span className="inline-block mt-1 ml-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                                            Impersonated by{' '}
                                                            {impersonatedActor.userName ||
                                                                impersonatedActor.userEmail ||
                                                                impersonatedActor.userId}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className="font-mono font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                                                        {log.actionType}
                                                    </span>
                                                    <div className="text-[11px] text-slate-400 mt-1">
                                                        Resource: {log.resource}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 max-w-sm">
                                                    <p className="font-medium text-slate-800">
                                                        {log.description}
                                                    </p>
                                                    <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                                                        {log.method} {log.path}
                                                    </p>
                                                    {log.metadata && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setExpandedId(isExpanded ? null : log._id)
                                                            }
                                                            className="text-[11px] font-semibold text-indigo-600 hover:underline mt-1"
                                                        >
                                                            {isExpanded ? 'Hide metadata' : 'View metadata'}
                                                        </button>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span
                                                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                                            log.outcome === 'success'
                                                                ? 'bg-emerald-50 text-emerald-700'
                                                                : 'bg-rose-50 text-rose-700'
                                                        }`}
                                                    >
                                                        {log.outcome} ({log.statusCode})
                                                    </span>
                                                </td>
                                            </tr>
                                            {isExpanded && log.metadata && (
                                                <tr className="bg-slate-50/90">
                                                    <td colSpan={5} className="px-4 py-3">
                                                        <pre className="text-[11px] font-mono text-slate-700 overflow-x-auto bg-white p-3 rounded-xl border border-slate-200">
                                                            {JSON.stringify(log.metadata, null, 2)}
                                                        </pre>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {totalPages > 1 && (
                    <div className="flex justify-center py-4 border-t border-slate-100">
                        <Pagination
                            shape="rounded"
                            color="primary"
                            count={totalPages}
                            page={page}
                            onChange={(_e, nextPage) => setPage(nextPage)}
                        />
                    </div>
                )}
            </div>
        </div>
    );
};

export default EventLogs;
