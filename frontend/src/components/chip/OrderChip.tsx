import React from 'react';
import { Chip, ChipProps } from '@mui/material';
import { OrderStatus } from '../../types';

const ChipCustom: React.FC<{ status: OrderStatus }> = ({ status }) => {
    const getChipProps = (value: OrderStatus): Pick<ChipProps, 'color' | 'label' | 'style'> => {
        switch (value) {
            case 'confirmed':
                return { color: 'success', label: 'Confirmed' };
            case 'delivered':
                return { color: 'info', label: 'Delivered' };
            case 'outfordelivery':
                return { color: 'warning', label: 'Out for Delivery' };
            case 'pending':
                return { color: 'default', label: 'Pending' };
            case 'preparing':
                return { color: 'primary', label: 'Preparing' };
            case 'failed':
                return { color: 'error', label: 'Payment Failed' };
            case 'cancelled':
                return { color: 'default', label: 'Cancelled' };
            default:
                return { color: 'default', label: 'Unknown Status' };
        }
    };

    const chipProps = getChipProps(status);

    return <Chip {...chipProps} size="small" />;
};

export default ChipCustom;
