import React from 'react';
import { Button } from '@mui/material';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import { IBranchListItem } from '../../types';
import AppDialog from '../common/AppDialog';
import BranchFeatureSettingsCard from '../common/BranchFeatureSettingsCard';

interface BranchFeaturesModalProps {
    open: boolean;
    branch: IBranchListItem | null;
    onClose: () => void;
}

const BranchFeaturesModal: React.FC<BranchFeaturesModalProps> = ({ open, branch, onClose }) => {
    return (
        <AppDialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            accent="indigo"
            surfaceContent
            icon={<TuneOutlinedIcon fontSize="small" />}
            title={branch ? `${branch.name} — Feature Toggles` : 'Branch Feature Toggles'}
            subtitle="Configure checkout, payment methods, and customer capabilities for this branch"
            actions={
                <Button onClick={onClose} sx={{ textTransform: 'none', fontWeight: 600 }}>
                    Close
                </Button>
            }
        >
            {branch && (
                <BranchFeatureSettingsCard
                    restaurantId={branch._id}
                    branchName={branch.name}
                    accentColor="indigo"
                    inModal
                />
            )}
        </AppDialog>
    );
};

export default BranchFeaturesModal;
