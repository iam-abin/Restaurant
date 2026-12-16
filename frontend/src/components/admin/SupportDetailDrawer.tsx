import { FormEvent, useEffect, useState } from 'react';
import { Button, Chip, CircularProgress, Drawer, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import { updateAdminSupportStatusApi } from '../../api/apiMethods';
import {
    SUPPORT_STATUS_VALUES,
    UpdateSupportStatusFormSchema,
    updateSupportStatusSchema,
    validateWithSchema,
} from '../../schema';
import { ISupportRequest, SupportRequestStatus } from '../../types';
import { hotToastMessage } from '../../utils';

interface SupportDetailDrawerProps {
    open: boolean;
    item: ISupportRequest | null;
    onClose: () => void;
    onUpdated: () => void;
}

const inputClass =
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20';

const SupportDetailDrawer: React.FC<SupportDetailDrawerProps> = ({ open, item, onClose, onUpdated }) => {
    const [status, setStatus] = useState<SupportRequestStatus>('open');
    const [adminNote, setAdminNote] = useState<string>('');
    const [errors, setErrors] = useState<Partial<Record<keyof UpdateSupportStatusFormSchema, string>>>({});
    const [isSaving, setIsSaving] = useState<boolean>(false);

    useEffect(() => {
        if (item) {
            setStatus(item.status);
            setAdminNote(item.adminNote || '');
            setErrors({});
        }
    }, [item]);

    const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
        e.preventDefault();
        if (!item) return;

        setErrors({});
        const validation = validateWithSchema(updateSupportStatusSchema, { status, adminNote });
        if (!validation.success) {
            setErrors(validation.errors as Partial<Record<keyof UpdateSupportStatusFormSchema, string>>);
            return;
        }

        setIsSaving(true);
        try {
            const response = await updateAdminSupportStatusApi(item._id, validation.data);
            hotToastMessage(response.message, 'success');
            onUpdated();
            onClose();
        } catch (err: unknown) {
            hotToastMessage((err as Error).message || 'Failed to update status.', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Drawer
            anchor="right"
            open={open}
            onClose={() => !isSaving && onClose()}
            PaperProps={{
                sx: {
                    width: { xs: '100%', sm: 520 },
                    backgroundColor: (theme) => (theme.palette.mode === 'dark' ? '#0b1120' : '#f8fafc'),
                },
            }}
        >
            {item && (
                <div className="flex flex-col h-full">
                    <div className="bg-slate-950 text-white px-6 py-5 flex items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/10 text-amber-300">
                                    {item.type === 'contact' ? (
                                        <MailOutlineIcon sx={{ fontSize: 13 }} />
                                    ) : (
                                        <ConfirmationNumberOutlinedIcon sx={{ fontSize: 13 }} />
                                    )}
                                    {item.type === 'contact' ? 'Contact Us Inquiry' : 'Customer Ticket'}
                                </span>
                                <span className="font-mono text-xs text-slate-300">{item.ticketNumber}</span>
                            </div>
                            <h2 className="text-lg font-bold truncate">{item.subject}</h2>
                        </div>
                        <IconButton size="small" onClick={onClose} sx={{ color: '#cbd5e1' }}>
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    </div>

                    <div className="p-6 space-y-5 flex-1 overflow-y-auto">
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 text-xs">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Client Details
                            </p>
                            <div className="grid grid-cols-2 gap-3 pt-1">
                                <div>
                                    <span className="text-slate-400 block">Name</span>
                                    <span className="font-semibold text-slate-900">{item.name}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">Email</span>
                                    <span className="font-semibold text-slate-900 break-all">
                                        {item.email}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">Phone</span>
                                    <span className="font-semibold text-slate-900">
                                        {item.phone || 'Not provided'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block">Submitted</span>
                                    <span className="font-semibold text-slate-900">
                                        {new Date(item.createdAt).toLocaleString()}
                                    </span>
                                </div>
                                {item.category && (
                                    <div>
                                        <span className="text-slate-400 block">Category</span>
                                        <span className="font-semibold text-slate-900 capitalize">
                                            {item.category.replace('_', ' ')}
                                        </span>
                                    </div>
                                )}
                                {item.orderReference && (
                                    <div>
                                        <span className="text-slate-400 block">Order Ref</span>
                                        <span className="font-mono font-semibold text-slate-900">
                                            {item.orderReference}
                                        </span>
                                    </div>
                                )}
                            </div>
                            <div className="pt-2 flex flex-wrap gap-2">
                                <Chip
                                    size="small"
                                    label={`Priority: ${item.priority}`}
                                    color={item.priority === 'high' ? 'error' : 'default'}
                                    variant="outlined"
                                />
                                <Chip
                                    size="small"
                                    label={`Current: ${item.status.replace('_', ' ')}`}
                                    variant="outlined"
                                />
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Client Message
                            </p>
                            <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                                {item.message}
                            </p>
                        </div>

                        <form
                            noValidate
                            onSubmit={handleSubmit}
                            className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4"
                        >
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Super Admin Resolution
                            </p>

                            <div>
                                <label
                                    htmlFor="support-admin-status"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Status
                                </label>
                                <select
                                    id="support-admin-status"
                                    value={status}
                                    onChange={(e) => setStatus(e.target.value as SupportRequestStatus)}
                                    className={inputClass}
                                >
                                    {SUPPORT_STATUS_VALUES.map((val) => (
                                        <option key={val} value={val}>
                                            {val.replace('_', ' ').toUpperCase()}
                                        </option>
                                    ))}
                                </select>
                                {errors.status && (
                                    <p className="mt-1 text-xs text-rose-600">{errors.status}</p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="support-admin-note"
                                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                                >
                                    Response / Note (Visible on customer tickets)
                                </label>
                                <textarea
                                    id="support-admin-note"
                                    rows={4}
                                    value={adminNote}
                                    onChange={(e) => setAdminNote(e.target.value)}
                                    placeholder="Add a response or resolution summary..."
                                    className={inputClass}
                                />
                                {errors.adminNote && (
                                    <p className="mt-1 text-xs text-rose-600">{errors.adminNote}</p>
                                )}
                            </div>

                            <Button
                                type="submit"
                                fullWidth
                                variant="contained"
                                disabled={isSaving}
                                sx={{
                                    backgroundColor: '#4f46e5',
                                    '&:hover': { backgroundColor: '#4338ca' },
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    borderRadius: '10px',
                                    py: 1.2,
                                }}
                            >
                                {isSaving ? <CircularProgress size={18} color="inherit" /> : 'Save Update'}
                            </Button>
                        </form>
                    </div>
                </div>
            )}
        </Drawer>
    );
};

export default SupportDetailDrawer;
