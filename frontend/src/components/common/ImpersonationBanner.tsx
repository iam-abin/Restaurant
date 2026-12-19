import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { CircularProgress } from '@mui/material';
import SupervisorAccountOutlinedIcon from '@mui/icons-material/SupervisorAccountOutlined';
import UndoOutlinedIcon from '@mui/icons-material/UndoOutlined';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { RootState } from '../../redux/store';
import { stopImpersonationThunk } from '../../redux/thunk/authThunk';
import { clearPortalReduxState } from '../../utils/impersonation';

const ImpersonationBanner: React.FC = () => {
    const authData = useAppSelector((store: RootState) => store.authReducer.authData);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [switchingBack, setSwitchingBack] = useState<boolean>(false);

    if (!authData?.impersonatedBy) {
        return null;
    }

    const handleSwitchBack = async (): Promise<void> => {
        if (switchingBack) return;
        setSwitchingBack(true);
        try {
            const result = await dispatch(stopImpersonationThunk());
            if (result.meta.requestStatus === 'fulfilled') {
                clearPortalReduxState(dispatch);
                navigate('/admin/roles-permissions');
            }
        } finally {
            setSwitchingBack(false);
        }
    };

    return (
        <div
            role="status"
            aria-live="polite"
            className="w-full bg-amber-500 text-slate-950 border-b border-amber-600/40 shadow-sm z-40"
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2 min-w-0">
                    <SupervisorAccountOutlinedIcon fontSize="small" className="shrink-0 text-slate-900" />
                    <p className="font-medium truncate">
                        Impersonating <span className="font-bold">{authData.name}</span> ({authData.role})
                        <span className="hidden sm:inline text-slate-900/80">
                            {' '}
                            — signed in as {authData.impersonatedBy.name}
                        </span>
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void handleSwitchBack()}
                    disabled={switchingBack}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-950 text-white hover:bg-slate-800 text-xs font-semibold transition-colors disabled:opacity-60 shrink-0"
                >
                    {switchingBack ? (
                        <CircularProgress size={13} color="inherit" />
                    ) : (
                        <UndoOutlinedIcon sx={{ fontSize: 15 }} />
                    )}
                    {switchingBack ? 'Switching back...' : 'Switch Back to Super Admin'}
                </button>
            </div>
        </div>
    );
};

export default ImpersonationBanner;
