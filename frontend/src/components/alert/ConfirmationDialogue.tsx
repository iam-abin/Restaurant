import React from 'react';
import Dialog from '@mui/material/Dialog';
import Fade from '@mui/material/Fade';
import IconButton from '@mui/material/IconButton';
import { TransitionProps } from '@mui/material/transitions';
import CloseIcon from '@mui/icons-material/Close';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined';
import { useThemeMode } from '../../context/themeContext';

const Transition = React.forwardRef(function Transition(
    props: TransitionProps & {
        children: React.ReactElement;
    },
    ref: React.Ref<unknown>,
) {
    return <Fade ref={ref} {...props} />;
});

interface IConfirmationDialogueProps {
    open: boolean;
    setOpen: (value: boolean) => void;
    title: string;
    description: string;
    onAgree: () => void;
    onDisagree?: () => void;
    closeText?: string;
    okayText?: string;
    tone?: 'default' | 'danger';
}

const isDestructiveAction = (title: string, okayText: string): boolean => {
    const combined = `${title} ${okayText}`.toLowerCase();
    return /\b(delete|remove|block|logout|sign out|disable|cancel order)\b/.test(combined);
};

const ConfirmationDialogue: React.FC<IConfirmationDialogueProps> = ({
    open,
    setOpen,
    title,
    description,
    onAgree,
    onDisagree,
    closeText = 'Cancel',
    okayText = 'Confirm',
    tone,
}) => {
    const { isDark } = useThemeMode();

    const handleClose = (): void => {
        onDisagree?.();
        setOpen(false);
    };

    const destructive = tone === 'danger' || (!tone && isDestructiveAction(title, okayText));

    return (
        <Dialog
            open={open}
            TransitionComponent={Transition}
            transitionDuration={160}
            keepMounted
            onClose={handleClose}
            aria-labelledby="confirmation-dialog-title"
            aria-describedby="confirmation-dialog-description"
            slotProps={{
                backdrop: {
                    sx: {
                        backgroundColor: 'rgba(15, 23, 42, 0.5)',
                        backdropFilter: 'blur(3px)',
                    },
                },
            }}
            PaperProps={{
                sx: {
                    width: '100%',
                    maxWidth: '420px',
                    borderRadius: '18px',
                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                    border: isDark ? '1px solid rgba(148, 163, 184, 0.2)' : '1px solid #e2e8f0',
                    boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.3)',
                    overflow: 'hidden',
                    m: 2,
                },
            }}
        >
            <div className="p-6">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                                destructive
                                    ? 'bg-rose-50 text-rose-600 border border-rose-200/80'
                                    : 'bg-amber-50 text-orange-600 border border-amber-200/80'
                            }`}
                        >
                            {destructive ? (
                                <WarningAmberOutlinedIcon fontSize="small" />
                            ) : (
                                <HelpOutlineOutlinedIcon fontSize="small" />
                            )}
                        </div>

                        <div className="pt-0.5">
                            <h2
                                id="confirmation-dialog-title"
                                className="text-base font-bold text-slate-900 leading-snug"
                            >
                                {title}
                            </h2>
                            <p
                                id="confirmation-dialog-description"
                                className="text-sm text-slate-500 mt-1.5 leading-relaxed"
                            >
                                {description}
                            </p>
                        </div>
                    </div>

                    <IconButton
                        onClick={handleClose}
                        size="small"
                        aria-label="Close dialog"
                        sx={{
                            color: '#64748b',
                            '&:hover': {
                                backgroundColor: (theme) =>
                                    theme.palette.mode === 'dark' ? 'rgba(148, 163, 184, 0.14)' : '#f1f5f9',
                                color: (theme) => (theme.palette.mode === 'dark' ? '#f1f5f9' : '#0f172a'),
                            },
                            mt: -0.5,
                            mr: -0.5,
                        }}
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </div>
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                    type="button"
                    onClick={handleClose}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition-colors"
                >
                    {closeText}
                </button>
                <button
                    type="button"
                    onClick={() => {
                        onAgree();
                        setOpen(false);
                    }}
                    className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors shadow-sm ${
                        destructive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-slate-900 hover:bg-orange-600'
                    }`}
                >
                    {okayText}
                </button>
            </div>
        </Dialog>
    );
};

export default ConfirmationDialogue;
