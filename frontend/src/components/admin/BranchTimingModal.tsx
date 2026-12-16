import React from 'react';
import { Button } from '@mui/material';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import { IBranchListItem } from '../../types';
import BranchTimingHolidayPanel from '../common/BranchTimingHolidayPanel';
import AppDialog from '../common/AppDialog';

interface IBranchTimingModalProps {
    open: boolean;
    branch: IBranchListItem | null;
    onClose: () => void;
    onUpdated?: () => void;
}

const BranchTimingModal: React.FC<IBranchTimingModalProps> = ({ open, branch, onClose, onUpdated }) => {
    return (
        <AppDialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            accent="indigo"
            surfaceContent
            icon={<ScheduleOutlinedIcon fontSize="small" />}
            title={branch ? `${branch.name} — Timings & Holidays` : 'Branch Timings & Holidays'}
            subtitle="Configure weekly open/close hours or schedule branch-specific holidays"
            actions={
                <Button onClick={onClose} sx={{ textTransform: 'none', fontWeight: 600 }}>
                    Close
                </Button>
            }
        >
            {branch && (
                <BranchTimingHolidayPanel
                    restaurantId={branch._id}
                    branchName={branch.name}
                    accentColor="indigo"
                    onUpdated={() => onUpdated?.()}
                />
            )}
        </AppDialog>
    );
};

export default BranchTimingModal;
