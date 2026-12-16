import React, { useEffect, useState } from 'react';
import { Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import { getDefaultBranchTimingApi, updateDefaultBranchTimingApi } from '../../api/apiMethods/restaurant';
import { IDayTiming } from '../../types';
import { hotToastMessage } from '../../utils';
import WeeklyTimingEditor, {
    createDefaultWeeklyTimingState,
    validateWeeklyTiming,
} from '../common/WeeklyTimingEditor';

interface IDefaultTimingModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess?: () => void;
}

const DefaultTimingModal: React.FC<IDefaultTimingModalProps> = ({ open, onClose, onSuccess }) => {
    const [weeklyTiming, setWeeklyTiming] = useState<IDayTiming[]>(createDefaultWeeklyTimingState());
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);

    useEffect(() => {
        if (!open) return;
        let mounted = true;
        (async () => {
            setIsLoading(true);
            try {
                const res = await getDefaultBranchTimingApi();
                if (mounted && res.data?.weeklyTiming) {
                    setWeeklyTiming(res.data.weeklyTiming);
                }
            } catch (error: unknown) {
                hotToastMessage((error as Error).message || 'Failed to load default timing', 'error');
            } finally {
                if (mounted) setIsLoading(false);
            }
        })();
        return () => {
            mounted = false;
        };
    }, [open]);

    const handleSave = async (): Promise<void> => {
        const validationError = validateWeeklyTiming(weeklyTiming);
        if (validationError) {
            hotToastMessage(validationError, 'error');
            return;
        }

        setIsSaving(true);
        try {
            const res = await updateDefaultBranchTimingApi(weeklyTiming);
            hotToastMessage(res.message || 'Default timing updated for branches', 'success');
            onSuccess?.();
            onClose();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to save default timing', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <Dialog
            open={open}
            onClose={() => !isSaving && onClose()}
            fullWidth
            maxWidth="md"
            PaperProps={{ sx: { borderRadius: '18px' } }}
        >
            <DialogTitle sx={{ fontWeight: 700, pb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                <ScheduleOutlinedIcon className="text-indigo-600" />
                <span>SuperAdmin Default Branch Timing</span>
            </DialogTitle>
            <DialogContent dividers>
                <p className="text-xs text-slate-500 mb-4">
                    All branches configured to use default timing will inherit this Monday–Sunday schedule
                    automatically. Branches with custom timings can reset to these hours anytime.
                </p>

                {isLoading ? (
                    <div className="py-10 flex justify-center items-center gap-2 text-xs text-slate-500">
                        <CircularProgress size={20} />
                        <span>Loading default timing...</span>
                    </div>
                ) : (
                    <WeeklyTimingEditor
                        weeklyTiming={weeklyTiming}
                        onChange={setWeeklyTiming}
                        disabled={isSaving}
                    />
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 2 }}>
                <Button
                    onClick={onClose}
                    disabled={isSaving}
                    sx={{ textTransform: 'none', color: '#475569' }}
                >
                    Cancel
                </Button>
                <Button
                    type="button"
                    variant="contained"
                    disabled={isLoading || isSaving}
                    onClick={handleSave}
                    sx={{
                        backgroundColor: '#4f46e5',
                        '&:hover': { backgroundColor: '#4338ca' },
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '10px',
                        px: 2.5,
                    }}
                >
                    {isSaving ? 'Saving...' : 'Save Default Timing'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default DefaultTimingModal;
