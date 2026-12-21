import React from 'react';
import {
    Breakpoint,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Fade,
    IconButton,
} from '@mui/material';
import { TransitionProps } from '@mui/material/transitions';
import CloseIcon from '@mui/icons-material/Close';

const DialogTransition = React.forwardRef(function DialogTransition(
    props: TransitionProps & { children: React.ReactElement },
    ref: React.Ref<unknown>,
) {
    return <Fade ref={ref} {...props} />;
});

export type AppDialogAccent = 'indigo' | 'emerald' | 'orange' | 'amber' | 'slate';

const ACCENT_BADGE_MAP: Record<AppDialogAccent, string> = {
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-200',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    orange: 'bg-orange-50 text-orange-600 border-orange-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

interface AppDialogProps {
    open: boolean;
    onClose: () => void;
    disableClose?: boolean;
    maxWidth?: Breakpoint;
    title: string;
    subtitle?: string;
    icon?: React.ReactNode;
    accent?: AppDialogAccent;
    onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
    actions?: React.ReactNode;
    surfaceContent?: boolean;
    children: React.ReactNode;
}

const AppDialog: React.FC<AppDialogProps> = ({
    open,
    onClose,
    disableClose = false,
    maxWidth = 'sm',
    title,
    subtitle,
    icon,
    accent = 'indigo',
    onSubmit,
    actions,
    surfaceContent = false,
    children,
}) => {
    const inner = (
        <>
            <DialogTitle
                sx={{
                    px: 3,
                    py: 2,
                    borderBottom: 1,
                    borderColor: 'divider',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 2,
                }}
            >
                <div className="flex items-center gap-3 min-w-0">
                    {icon && (
                        <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${ACCENT_BADGE_MAP[accent]}`}
                        >
                            {icon}
                        </div>
                    )}
                    <div className="min-w-0">
                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                            {title}
                        </h2>
                        {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
                    </div>
                </div>

                <IconButton
                    size="small"
                    onClick={() => !disableClose && onClose()}
                    disabled={disableClose}
                    aria-label="Close modal"
                    sx={{
                        color: 'text.secondary',
                        borderRadius: '10px',
                    }}
                >
                    <CloseIcon fontSize="small" />
                </IconButton>
            </DialogTitle>

            <DialogContent
                dividers
                sx={{
                    flex: '1 1 auto',
                    minHeight: 0,
                    overflowY: 'auto',
                    p: { xs: 2.5, sm: 3 },
                    ...(surfaceContent
                        ? {
                              backgroundColor: (theme) =>
                                  theme.palette.mode === 'dark' ? '#0b1120' : '#f8fafc',
                          }
                        : {}),
                }}
            >
                {children}
            </DialogContent>

            {actions && (
                <DialogActions
                    sx={{
                        px: 3,
                        py: 2,
                        gap: 1.5,
                        borderTop: 1,
                        borderColor: 'divider',
                    }}
                >
                    {actions}
                </DialogActions>
            )}
        </>
    );

    return (
        <Dialog
            open={open}
            onClose={() => !disableClose && onClose()}
            fullWidth
            maxWidth={maxWidth}
            TransitionComponent={DialogTransition}
            transitionDuration={160}
            slotProps={{
                backdrop: {
                    sx: {
                        backgroundColor: 'rgba(2, 6, 23, 0.55)',
                        backdropFilter: 'blur(4px)',
                    },
                },
            }}
            PaperProps={{
                sx: {
                    borderRadius: '20px',
                    boxShadow: '0 24px 56px -12px rgba(2, 6, 23, 0.35)',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    maxHeight: 'calc(100dvh - 48px)',
                },
            }}
        >
            {onSubmit ? (
                <form noValidate onSubmit={onSubmit} className="flex flex-col min-h-0 flex-1 overflow-hidden">
                    {inner}
                </form>
            ) : (
                inner
            )}
        </Dialog>
    );
};

export default AppDialog;
