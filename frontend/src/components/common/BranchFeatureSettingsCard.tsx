import React, { useCallback, useEffect, useState } from 'react';
import { Button, CircularProgress } from '@mui/material';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import { getBranchFeaturesApi, resetBranchFeaturesApi, updateBranchFeaturesApi } from '../../api/apiMethods';
import { IBranchFeatureSettings, IBranchFeatureSettingsResponse } from '../../types';
import { hotToastMessage } from '../../utils';
import { useConfirmationContext } from '../../context/confirmationContext';
import FeatureTogglesPanel from './FeatureTogglesPanel';
import ApiErrorState from './ApiErrorState';

interface BranchFeatureSettingsCardProps {
    restaurantId: string;
    branchName?: string;
    accentColor?: 'emerald' | 'indigo';
    inModal?: boolean;
}

const BranchFeatureSettingsCard: React.FC<BranchFeatureSettingsCardProps> = ({
    restaurantId,
    branchName,
    accentColor = 'emerald',
    inModal = false,
}) => {
    const { showConfirmation } = useConfirmationContext();
    const [loading, setLoading] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [data, setData] = useState<IBranchFeatureSettingsResponse | null>(null);
    const [draft, setDraft] = useState<IBranchFeatureSettings | null>(null);

    const loadSettings = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await getBranchFeaturesApi(restaurantId);
            if (res.data) {
                setData(res.data);
                setDraft(res.data.branchFeatures);
            }
        } catch (err: unknown) {
            setError((err as Error).message || 'Unable to load branch feature settings');
        } finally {
            setLoading(false);
        }
    }, [restaurantId]);

    useEffect(() => {
        if (restaurantId) {
            void loadSettings();
        }
    }, [restaurantId, loadSettings]);

    const handleSave = async (): Promise<void> => {
        if (!draft) return;
        setSaving(true);
        try {
            const res = await updateBranchFeaturesApi(restaurantId, draft);
            if (res.data) {
                setData(res.data);
                setDraft(res.data.branchFeatures);
            }
            hotToastMessage(res.message || 'Branch feature settings updated', 'success');
        } catch (err: unknown) {
            hotToastMessage((err as Error).message || 'Failed to save branch feature settings', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleReset = (): void => {
        showConfirmation({
            title: 'Reset branch features to platform defaults?',
            description: `This will align ${branchName || 'this branch'} with SuperAdmin default feature settings.`,
            okayText: 'Reset to Defaults',
            closeText: 'Cancel',
            onAgree: async () => {
                setSaving(true);
                try {
                    const res = await resetBranchFeaturesApi(restaurantId);
                    if (res.data) {
                        setData(res.data);
                        setDraft(res.data.branchFeatures);
                    }
                    hotToastMessage(res.message || 'Reset to platform defaults', 'success');
                } catch (err: unknown) {
                    hotToastMessage((err as Error).message || 'Failed to reset feature settings', 'error');
                } finally {
                    setSaving(false);
                }
            },
        });
    };

    if (loading) {
        return (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <CircularProgress size={18} />
                <span>Loading branch feature settings...</span>
            </div>
        );
    }

    if (error || !data || !draft) {
        return (
            <div className="bg-white rounded-2xl border border-rose-200">
                <ApiErrorState message={error || 'Feature settings unavailable'} onRetry={loadSettings} />
            </div>
        );
    }

    const isIndigo = accentColor === 'indigo';

    return (
        <div className="space-y-4">
            <div
                className={`${
                    inModal ? '' : 'bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6'
                } space-y-4`}
            >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                                isIndigo
                                    ? 'bg-indigo-50 text-indigo-600 border-indigo-200'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            }`}
                        >
                            <TuneOutlinedIcon fontSize="small" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-bold text-slate-900">
                                    Branch Features &amp; Payment Methods
                                </h3>
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                        data.usesDefaultFeatures
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-amber-50 text-amber-800 border-amber-200'
                                    }`}
                                >
                                    {data.usesDefaultFeatures
                                        ? 'Using Platform Defaults'
                                        : 'Custom Overrides'}
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Enable or disable checkout, cart, payment methods, and ratings for{' '}
                                {branchName || 'this branch'}. Global restrictions from SuperAdmin still
                                apply.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<RestartAltOutlinedIcon fontSize="small" />}
                            disabled={saving || data.usesDefaultFeatures}
                            onClick={handleReset}
                            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '10px' }}
                        >
                            Reset to Defaults
                        </Button>
                        <Button
                            size="small"
                            variant="contained"
                            disabled={saving}
                            onClick={handleSave}
                            sx={{
                                textTransform: 'none',
                                fontWeight: 600,
                                borderRadius: '10px',
                                backgroundColor: isIndigo ? '#4f46e5' : '#059669',
                                '&:hover': { backgroundColor: isIndigo ? '#4338ca' : '#047857' },
                            }}
                        >
                            {saving ? 'Saving...' : 'Save Features'}
                        </Button>
                    </div>
                </div>

                <FeatureTogglesPanel
                    mode="branch"
                    features={draft}
                    globalFeatures={data.globalFeatures}
                    disabled={saving}
                    onChange={(next) => setDraft(next as IBranchFeatureSettings)}
                />
            </div>
        </div>
    );
};

export default BranchFeatureSettingsCard;
