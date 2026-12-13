import React from 'react';
import toast from 'react-hot-toast';
import ToastCard, { HotToastType } from '../components/toast/ToastCard';

/**
 * Displays a modern bottom-right toast notification for success, warning, or error messages.
 */
export const hotToastMessage = (msg: string, type: HotToastType): void => {
    const resolvedType: HotToastType =
        type === 'error' || type === 'warn' || type === 'success' ? type : 'success';
    const resolvedMessage = msg?.trim() || (resolvedType === 'error' ? 'Something went wrong.' : 'Done.');

    toast.custom((t) =>
        React.createElement(ToastCard, {
            toastInstance: t,
            message: resolvedMessage,
            type: resolvedType,
        }),
    );
};
