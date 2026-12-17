import { ChangeEvent, FormEvent, useCallback, useEffect, useState } from 'react';
import { Chip, CircularProgress, FormControl, MenuItem, Pagination, Select } from '@mui/material';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import ApiErrorState from '../../components/common/ApiErrorState';
import TicketDetailsModal from '../../components/modal/TicketDetailsModal';

import { getMyTicketsApi, getPublicPlatformFeaturesApi, raiseTicketApi } from '../../api/apiMethods';
import { useAppSelector } from '../../redux/hooks';
import { RaiseTicketFormSchema, raiseTicketSchema, validateWithSchema } from '../../schema';
import {
    ICustomerTicketsResponse,
    ISupportRequest,
    SupportPriority,
    SupportRequestStatus,
    TicketCategory,
} from '../../types';
import { hotToastMessage } from '../../utils';

const CATEGORY_OPTIONS: { value: TicketCategory; label: string }[] = [
    { value: 'order_issue', label: 'Order Issue' },
    { value: 'payment_refund', label: 'Payment & Refund' },
    { value: 'delivery_delay', label: 'Delivery Delay' },
    { value: 'food_quality', label: 'Food Quality' },
    { value: 'account_login', label: 'Account & Login' },
    { value: 'other', label: 'Other' },
];

const PRIORITY_OPTIONS: { value: SupportPriority; label: string }[] = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
];

const INITIAL_TICKET_FORM: RaiseTicketFormSchema = {
    category: 'order_issue',
    priority: 'medium',
    orderReference: '',
    subject: '',
    message: '',
};

const getStatusColor = (status: SupportRequestStatus): 'warning' | 'info' | 'success' | 'default' => {
    if (status === 'open') return 'warning';
    if (status === 'in_progress') return 'info';
    if (status === 'resolved') return 'success';
    return 'default';
};

const inputClass =
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all';

const RaiseTicket: React.FC = () => {
    const authUser = useAppSelector((store) => store.authReducer.authData);

    const [form, setForm] = useState<RaiseTicketFormSchema>(INITIAL_TICKET_FORM);
    const [errors, setErrors] = useState<Partial<Record<keyof RaiseTicketFormSchema, string>>>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

    const [tickets, setTickets] = useState<ISupportRequest[]>([]);
    const [selectedTicket, setSelectedTicket] = useState<ISupportRequest | null>(null);
    const [statusFilter, setStatusFilter] = useState<SupportRequestStatus | ''>('');
    const [page, setPage] = useState<number>(1);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [isLoadingTickets, setIsLoadingTickets] = useState<boolean>(true);
    const [ticketsError, setTicketsError] = useState<string | null>(null);
    const [supportTicketsEnabled, setSupportTicketsEnabled] = useState<boolean>(true);

    useEffect(() => {
        let mounted = true;
        void getPublicPlatformFeaturesApi()
            .then((res) => {
                if (mounted && res.data) {
                    setSupportTicketsEnabled(res.data.supportTicketsEnabled);
                }
            })
            .catch(() => undefined);
        return () => {
            mounted = false;
        };
    }, []);

    const fetchTickets = useCallback(async () => {
        setIsLoadingTickets(true);
        setTicketsError(null);
        try {
            const response = await getMyTicketsApi({ page, limit: 5, status: statusFilter });
            const data = response.data as ICustomerTicketsResponse;
            setTickets(data?.items ?? []);
            setTotalPages(Math.max(data?.numberOfPages || 1, 1));
        } catch (err: unknown) {
            setTicketsError((err as Error).message || 'Unable to load your tickets.');
        } finally {
            setIsLoadingTickets(false);
        }
    }, [page, statusFilter]);

    useEffect(() => {
        void fetchTickets();
    }, [fetchTickets]);

    const handleFieldChange = (
        e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
    ): void => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: value }));
        if (errors[name as keyof RaiseTicketFormSchema]) {
            setErrors((prev) => ({ ...prev, [name]: undefined }));
        }
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
        e.preventDefault();
        setErrors({});
        const validation = validateWithSchema(raiseTicketSchema, form);
        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof RaiseTicketFormSchema, string>>);
            return;
        }

        setIsSubmitting(true);
        try {
            const response = await raiseTicketApi(validation.data);
            hotToastMessage(response.message, 'success');
            setForm(INITIAL_TICKET_FORM);
            setPage(1);
            await fetchTickets();
        } catch (err: unknown) {
            hotToastMessage((err as Error).message || 'Unable to submit ticket.', 'error');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="py-8 space-y-7">
            <div className="bg-slate-950 text-white rounded-3xl p-6 sm:p-8 border border-slate-800 shadow-lg flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-xs font-semibold">
                        <ConfirmationNumberOutlinedIcon sx={{ fontSize: 15 }} />
                        Customer Support Desk
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Raise a Support Ticket</h1>
                    <p className="text-xs sm:text-sm text-slate-300">
                        Signed in as <span className="font-semibold text-white">{authUser?.name}</span> (
                        {authUser?.email}). Our Super Admin team tracks and resolves every ticket directly.
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
                {/* Raise Ticket Form */}
                <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7">
                    <form noValidate onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">New Ticket Details</h2>
                            <p className="text-xs text-slate-500">
                                Describe your issue so we can assist you quickly.
                            </p>
                        </div>

                        {!supportTicketsEnabled && (
                            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                                Creating new support tickets is currently paused by the platform
                                administrator.
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label
                                    htmlFor="ticket-category"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Category
                                </label>
                                <select
                                    id="ticket-category"
                                    name="category"
                                    value={form.category}
                                    onChange={handleFieldChange}
                                    className={inputClass}
                                >
                                    {CATEGORY_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                                {errors.category && (
                                    <p className="mt-1 text-xs text-rose-600">{errors.category}</p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="ticket-priority"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Priority
                                </label>
                                <select
                                    id="ticket-priority"
                                    name="priority"
                                    value={form.priority}
                                    onChange={handleFieldChange}
                                    className={inputClass}
                                >
                                    {PRIORITY_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="ticket-order-ref"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Order Reference / ID (Optional)
                            </label>
                            <input
                                id="ticket-order-ref"
                                type="text"
                                name="orderReference"
                                value={form.orderReference ?? ''}
                                onChange={handleFieldChange}
                                placeholder="e.g. #ORD12345"
                                className={inputClass}
                            />
                            {errors.orderReference && (
                                <p className="mt-1 text-xs text-rose-600">{errors.orderReference}</p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="ticket-subject"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Subject
                            </label>
                            <input
                                id="ticket-subject"
                                type="text"
                                name="subject"
                                value={form.subject}
                                onChange={handleChangeSafe(handleFieldChange)}
                                placeholder="Brief summary of the issue"
                                className={inputClass}
                            />
                            {errors.subject && <p className="mt-1 text-xs text-rose-600">{errors.subject}</p>}
                        </div>

                        <div>
                            <label
                                htmlFor="ticket-message"
                                className="block text-xs font-semibold text-slate-700 mb-1.5"
                            >
                                Description
                            </label>
                            <textarea
                                id="ticket-message"
                                name="message"
                                rows={5}
                                value={form.message}
                                onChange={handleFieldChange}
                                placeholder="Include any order, item, or payment details..."
                                className={inputClass}
                            />
                            {errors.message && <p className="mt-1 text-xs text-rose-600">{errors.message}</p>}
                        </div>

                        <button
                            type="submit"
                            disabled={isSubmitting || !supportTicketsEnabled}
                            className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-orange-600 text-white shadow-sm disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                        >
                            {isSubmitting ? (
                                <CircularProgress size={14} color="inherit" />
                            ) : (
                                <SendOutlinedIcon sx={{ fontSize: 15 }} />
                            )}
                            <span>{isSubmitting ? 'Submitting Ticket...' : 'Submit Support Ticket'}</span>
                        </button>
                    </form>
                </section>

                {/* Customer's Own Tickets */}
                <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-7 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">My Tickets</h2>
                            <p className="text-xs text-slate-500">Track status and admin responses</p>
                        </div>

                        <FormControl size="small" sx={{ minWidth: 140 }}>
                            <Select
                                value={statusFilter}
                                displayEmpty
                                onChange={(e) => {
                                    setStatusFilter(e.target.value as SupportRequestStatus | '');
                                    setPage(1);
                                }}
                            >
                                <MenuItem value="">All Statuses</MenuItem>
                                <MenuItem value="open">Open</MenuItem>
                                <MenuItem value="in_progress">In Progress</MenuItem>
                                <MenuItem value="resolved">Resolved</MenuItem>
                                <MenuItem value="closed">Closed</MenuItem>
                            </Select>
                        </FormControl>
                    </div>

                    {isLoadingTickets ? (
                        <div className="py-10 flex justify-center">
                            <CircularProgress size={26} />
                        </div>
                    ) : ticketsError ? (
                        <ApiErrorState message={ticketsError} onRetry={fetchTickets} />
                    ) : tickets.length === 0 ? (
                        <div className="py-10 text-center text-sm text-slate-500">
                            No tickets submitted yet.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {tickets.map((ticket) => (
                                <article
                                    key={ticket._id}
                                    className="rounded-xl border border-slate-200 p-4 space-y-2 bg-slate-50"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-mono text-xs font-bold text-indigo-700">
                                            {ticket.ticketNumber}
                                        </span>
                                        <div className="flex items-center gap-1.5">
                                            {ticket.adminNote && (
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                    Admin Replied
                                                </span>
                                            )}
                                            <Chip
                                                size="small"
                                                label={ticket.status.replace('_', ' ')}
                                                color={getStatusColor(ticket.status)}
                                                variant="outlined"
                                            />
                                        </div>
                                    </div>
                                    <h3 className="text-sm font-bold text-slate-900">{ticket.subject}</h3>
                                    <p className="text-xs text-slate-600 line-clamp-2">{ticket.message}</p>
                                    <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-[11px] text-slate-400">
                                            {new Date(ticket.createdAt).toLocaleString()}
                                            {ticket.orderReference ? ` · Order ${ticket.orderReference}` : ''}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setSelectedTicket(ticket)}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                                        >
                                            <VisibilityOutlinedIcon sx={{ fontSize: 14 }} />
                                            View Details
                                        </button>
                                    </div>
                                </article>
                            ))}

                            {totalPages > 1 && (
                                <div className="pt-2 flex justify-center">
                                    <Pagination
                                        size="small"
                                        count={totalPages}
                                        page={page}
                                        onChange={(_e, next) => setPage(next)}
                                    />
                                </div>
                            )}
                        </div>
                    )}
                </section>
            </div>
            <TicketDetailsModal ticket={selectedTicket} onClose={() => setSelectedTicket(null)} />
        </div>
    );
};

const handleChangeSafe =
    (fn: (e: ChangeEvent<HTMLInputElement>) => void) => (e: ChangeEvent<HTMLInputElement>) =>
        fn(e);

export default RaiseTicket;
