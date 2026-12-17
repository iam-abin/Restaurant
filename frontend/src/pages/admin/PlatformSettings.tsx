import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CircularProgress } from '@mui/material';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import { getPlatformFeaturesApi, updatePlatformFeaturesApi } from '../../api/apiMethods';
import { IPlatformFeatureSettings } from '../../types';
import { hotToastMessage } from '../../utils';
import ApiErrorState from '../../components/common/ApiErrorState';
import FeatureTogglesPanel from '../../components/common/FeatureTogglesPanel';
import SettingsSubTabs, { ISettingsSubTabItem } from '../../components/settings/SettingsSubTabs';
import AppearanceSettingsPanel from '../../components/settings/AppearanceSettingsPanel';
import LandingShowcaseSettingsPanel from '../../components/settings/LandingShowcaseSettingsPanel';

type PlatformSettingsTab = 'features' | 'appearance' | 'landing';

const resolveTabFromParam = (tabParam: string | null): PlatformSettingsTab => {
    if (tabParam === 'appearance') return 'appearance';
    if (tabParam === 'landing') return 'landing';
    return 'features';
};

const PlatformSettings: React.FC = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [activeTab, setActiveTab] = useState<PlatformSettingsTab>(() =>
        resolveTabFromParam(searchParams.get('tab')),
    );
    const [loading, setLoading] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [baseline, setBaseline] = useState<IPlatformFeatureSettings | null>(null);
    const [draft, setDraft] = useState<IPlatformFeatureSettings | null>(null);

    const handleTabChange = (nextTab: PlatformSettingsTab): void => {
        setActiveTab(nextTab);
        setSearchParams(nextTab === 'features' ? {} : { tab: nextTab }, { replace: true });
    };

    const loadPlatformSettings = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await getPlatformFeaturesApi();
            if (res.data) {
                setBaseline(res.data);
                setDraft(res.data);
            }
        } catch (err: unknown) {
            setError((err as Error).message || 'Unable to load platform feature settings.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadPlatformSettings();
    }, [loadPlatformSettings]);

    const handleSave = async (): Promise<void> => {
        if (!draft) return;
        setSaving(true);
        try {
            const res = await updatePlatformFeaturesApi(draft);
            if (res.data) {
                setBaseline(res.data);
                setDraft(res.data);
            }
            hotToastMessage(res.message || 'Platform feature settings saved', 'success');
        } catch (err: unknown) {
            hotToastMessage((err as Error).message || 'Failed to save settings', 'error');
        } finally {
            setSaving(false);
        }
    };

    const hasUnsavedChanges = Boolean(
        baseline && draft && JSON.stringify(baseline) !== JSON.stringify(draft),
    );

    const tabs: ISettingsSubTabItem<PlatformSettingsTab>[] = [
        {
            id: 'features',
            label: 'Feature Controls',
            icon: <TuneOutlinedIcon sx={{ fontSize: 17 }} />,
            ...(hasUnsavedChanges ? { badge: 'Unsaved' } : {}),
        },
        {
            id: 'appearance',
            label: 'Appearance & Themes',
            icon: <PaletteOutlinedIcon sx={{ fontSize: 17 }} />,
        },
        {
            id: 'landing',
            label: 'Landing Banner & Spotlight',
            icon: <PhotoLibraryOutlinedIcon sx={{ fontSize: 17 }} />,
        },
    ];

    const renderFeatureControlsTab = () => {
        if (loading) {
            return (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 flex justify-center items-center gap-3 text-sm text-slate-500">
                    <CircularProgress size={22} />
                    <span>Loading platform feature settings...</span>
                </div>
            );
        }

        if (error || !draft) {
            return (
                <div className="bg-white rounded-2xl border border-rose-200 shadow-sm">
                    <ApiErrorState
                        message={error || 'Unable to load settings'}
                        onRetry={loadPlatformSettings}
                    />
                </div>
            );
        }

        return (
            <div className="space-y-6">
                <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center shrink-0">
                            <SettingsOutlinedIcon />
                        </div>
                        <div>
                            <h2 className="text-xl font-extrabold text-slate-900">
                                Platform Feature Controls
                            </h2>
                            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                                Enable or disable checkout, payment methods, cart, ratings, blogs, and support
                                tickets globally. Branch Admins inherit these defaults and cannot override
                                globally disabled features.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => void loadPlatformSettings()}
                            disabled={saving}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer transition-colors"
                        >
                            <RefreshOutlinedIcon sx={{ fontSize: 16 }} />
                            Refresh
                        </button>
                        <button
                            type="button"
                            disabled={saving || !hasUnsavedChanges}
                            onClick={handleSave}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                            {saving ? (
                                <CircularProgress size={14} color="inherit" />
                            ) : (
                                <SaveOutlinedIcon sx={{ fontSize: 16 }} />
                            )}
                            {saving ? 'Saving...' : 'Save Settings'}
                        </button>
                    </div>
                </section>

                <FeatureTogglesPanel
                    mode="platform"
                    features={draft}
                    disabled={saving}
                    onChange={(next) => setDraft(next as IPlatformFeatureSettings)}
                />
            </div>
        );
    };

    return (
        <div className="space-y-5">
            <SettingsSubTabs
                tabs={tabs}
                activeTab={activeTab}
                onChange={handleTabChange}
                accentColor="indigo"
            />

            {activeTab === 'appearance' ? (
                <AppearanceSettingsPanel accentColor="indigo" />
            ) : activeTab === 'landing' ? (
                <LandingShowcaseSettingsPanel />
            ) : (
                renderFeatureControlsTab()
            )}
        </div>
    );
};

export default PlatformSettings;
