import { Chip, Dialog, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import SupportAgentOutlinedIcon from '@mui/icons-material/SupportAgentOutlined';
import { ISupportRequest, SupportRequestStatus } from '../../types';

interface TicketDetailsModalProps {
    ticket: ISupportRequest | null;
    onClose: () => void;
}

const getStatusColor = (status: SupportRequestStatus): 'warning' | 'info' | 'success' | 'default' => {
    if (status === 'open') return 'warning';
    if (status === 'in_progress') return 'info';
    if (status === 'resolved') return 'success';
    return 'default';
};

const TicketDetailsModal: React.FC<TicketDetailsModalProps> = ({ ticket, onClose }) => {
    return (
        <Dialog
            open={Boolean(ticket)}
            onClose={onClose}
            maxWidth="sm"
            fullWidth
            PaperProps={{ sx: { borderRadius: '20px', overflow: 'hidden' } }}
        >
            {ticket && (
                <div className="bg-white text-slate-900">
                    <div className="bg-slate-950 text-white px-6 py-5 flex items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/15 text-amber-300 border border-amber-400/30">
                                    <ConfirmationNumberOutlinedIcon sx={{ fontSize: 13 }} />
                                    {ticket.ticketNumber}
                                </span>
                                <Chip
                                    size="small"
                                    label={ticket.status.replace('_', ' ')}
                                    color={getStatusColor(ticket.status)}
                                />
                            </div>
                            <h2 className="text-lg font-bold truncate">{ticket.subject}</h2>
                        </div>
                        <IconButton size="small" onClick={onClose} sx={{ color: '#cbd5e1' }}>
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </div>

                    <div className="p-6 space-y-5">
                        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs">
                            <div>
                                <span className="text-slate-400 block">Category</span>
                                <span className="font-semibold text-slate-900 capitalize">
                                    {(ticket.category || 'other').replace('_', ' ')}
                                </span>
                            </div>
                            <div>
                                <span className="text-slate-400 block">Priority</span>
                                <span className="font-semibold text-slate-900 capitalize">
                                    {ticket.priority}
                                </span>
                            </div>
                            <div>
                                <span className="text-slate-400 block">Submitted</span>
                                <span className="font-semibold text-slate-900">
                                    {new Date(ticket.createdAt).toLocaleString()}
                                </span>
                            </div>
                            <div>
                                <span className="text-slate-400 block">Order Reference</span>
                                <span className="font-mono font-semibold text-slate-900">
                                    {ticket.orderReference || 'None'}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Your Description
                            </p>
                            <div className="rounded-xl border border-slate-200 p-4 text-sm text-slate-700 whitespace-pre-wrap leading-relaxed bg-white">
                                {ticket.message}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                                <SupportAgentOutlinedIcon sx={{ fontSize: 15 }} />
                                Super Admin Reply
                            </p>
                            {ticket.adminNote ? (
                                <div className="rounded-xl bg-emerald-50 border border-emerald-200 dark:border-emerald-500/30 p-4 space-y-1.5">
                                    <p className="text-sm font-medium text-emerald-900 dark:text-emerald-200 whitespace-pre-wrap leading-relaxed">
                                        {ticket.adminNote}
                                    </p>
                                    {ticket.resolvedAt && (
                                        <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                                            Updated {new Date(ticket.resolvedAt).toLocaleString()}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-500">
                                    No reply yet. Our Super Admin team is reviewing this ticket.
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 transition-colors"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </Dialog>
    );
};

export default TicketDetailsModal;
