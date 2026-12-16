import React from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { IBranchListItem } from '../../types';
import BranchTimingHolidayPanel from '../common/BranchTimingHolidayPanel';

interface IBranchTimingModalProps {
    open: boolean;
    branch: IBranchListItem | null;
    onClose: () => void;
    onUpdated?: () => void;
}

const BranchTimingModal: React.FC<IBranchTimingModalProps> = ({ open, branch, onClose, onUpdated }) => {
    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth="md"
            PaperProps={{ sx: { borderRadius: '18px' } }}
        >
            <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
                {branch ? `${branch.name} — Timings & Holidays` : 'Branch Timings & Holidays'}
            </DialogTitle>
            <DialogContent
                dividers
                sx={{
                    backgroundColor: (theme) => (theme.palette.mode === 'dark' ? '#0b1120' : '#f8fafc'),
                }}
            >
                {branch && (
                    <BranchTimingHolidayPanel
                        restaurantId={branch._id}
                        branchName={branch.name}
                        accentColor="indigo"
                        onUpdated={() => onUpdated?.()}
                    />
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, py: 1.5 }}>
                <Button onClick={onClose} sx={{ textTransform: 'none', fontWeight: 600 }}>
                    Close
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default BranchTimingModal;
