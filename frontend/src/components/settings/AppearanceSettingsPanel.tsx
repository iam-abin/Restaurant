import React, { useMemo, useState } from 'react';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import SettingsBrightnessOutlinedIcon from '@mui/icons-material/SettingsBrightnessOutlined';
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined';
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import {
    ResolvedColorScheme,
    resolveThemePalette,
    THEME_PRESET_MAP,
    THEME_PRESETS,
    ThemeMode,
    ThemePresetId,
} from '../../constants';
import { useThemeMode } from '../../context/themeContext';
import { hotToastMessage } from '../../utils';
import ThemePreviewScreen from './ThemePreviewScreen';

interface AppearanceSettingsPanelProps {
    accentColor?: 'indigo' | 'emerald';
}

const MODE_OPTIONS: {
    id: ThemeMode;
    label: string;
    description: string;
    icon: React.ReactNode;
}[] = [
    {
        id: 'light',
        label: 'Light',
        description: 'Crisp daylight surfaces',
        icon: <LightModeOutlinedIcon sx={{ fontSize: 18 }} />,
    },
    {
        id: 'dark',
        label: 'Dark',
        description: 'Low-glare evening surfaces',
        icon: <DarkModeOutlinedIcon sx={{ fontSize: 18 }} />,
    },
    {
        id: 'system',
        label: 'System',
        description: 'Follows OS preference',
        icon: <SettingsBrightnessOutlinedIcon sx={{ fontSize: 18 }} />,
    },
];

const AppearanceSettingsPanel: React.FC<AppearanceSettingsPanelProps> = ({ accentColor = 'indigo' }) => {
    const { mode, resolvedScheme, systemScheme, preset, setMode, setPreset, resetTheme } = useThemeMode();
    const [hoveredMode, setHoveredMode] = useState<ThemeMode | null>(null);
    const [hoveredPreset, setHoveredPreset] = useState<ThemePresetId | null>(null);

    const isDefaultState = mode === 'system' && preset === 'default';

    const previewTarget = useMemo(() => {
        if (hoveredPreset) {
            const def = THEME_PRESET_MAP[hoveredPreset];
            const scheme: ResolvedColorScheme = def.polarity === 'adaptive' ? resolvedScheme : def.polarity;
            return {
                presetDef: def,
                palette: resolveThemePalette(hoveredPreset, scheme),
                modeSummary:
                    def.polarity === 'adaptive'
                        ? mode === 'system'
                            ? `System (${scheme})`
                            : scheme === 'dark'
                              ? 'Dark'
                              : 'Light'
                        : def.polarity === 'dark'
                          ? 'Dark Theme'
                          : 'Light Theme',
                isLiveActive: hoveredPreset === preset,
            };
        }

        if (hoveredMode) {
            const nextScheme: ResolvedColorScheme = hoveredMode === 'system' ? systemScheme : hoveredMode;
            const currentDef = THEME_PRESET_MAP[preset];
            const targetPresetId: ThemePresetId =
                currentDef.polarity !== 'adaptive' && currentDef.polarity !== nextScheme ? 'default' : preset;
            const def = THEME_PRESET_MAP[targetPresetId];
            return {
                presetDef: def,
                palette: resolveThemePalette(targetPresetId, nextScheme),
                modeSummary:
                    hoveredMode === 'system'
                        ? `System (${systemScheme})`
                        : hoveredMode === 'dark'
                          ? 'Dark'
                          : 'Light',
                isLiveActive: hoveredMode === mode && targetPresetId === preset,
            };
        }

        const activeDef = THEME_PRESET_MAP[preset] ?? THEME_PRESET_MAP.default;
        return {
            presetDef: activeDef,
            palette: resolveThemePalette(preset, resolvedScheme),
            modeSummary:
                mode === 'system'
                    ? `System (${resolvedScheme})`
                    : resolvedScheme === 'dark'
                      ? 'Dark'
                      : 'Light',
            isLiveActive: true,
        };
    }, [hoveredMode, hoveredPreset, mode, preset, resolvedScheme, systemScheme]);

    const handleSelectMode = (nextMode: ThemeMode): void => {
        setMode(nextMode);
        const resolvedLabel =
            nextMode === 'system' ? `System (${systemScheme})` : nextMode === 'dark' ? 'Dark' : 'Light';
        hotToastMessage(`Color mode set to ${resolvedLabel}`, 'success');
    };

    const handleSelectPreset = (presetId: ThemePresetId): void => {
        setPreset(presetId);
        hotToastMessage(`Applied "${THEME_PRESET_MAP[presetId].name}" theme`, 'success');
    };

    const handleReset = (): void => {
        resetTheme();
        hotToastMessage('Appearance reset to System Default', 'success');
    };

    const headerIconClass =
        accentColor === 'emerald'
            ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
            : 'bg-indigo-50 text-indigo-600 border-indigo-200';
    const activeBorderRing =
        accentColor === 'emerald'
            ? 'border-emerald-500 ring-2 ring-emerald-500/20'
            : 'border-indigo-500 ring-2 ring-indigo-500/20';
    const activeBadgeText = accentColor === 'emerald' ? 'text-emerald-600' : 'text-indigo-600';

    return (
        <div className="space-y-6">
            {/* Appearance Studio Header */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                    <div
                        className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${headerIconClass}`}
                    >
                        <PaletteOutlinedIcon />
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-xl font-extrabold text-slate-900">Appearance & Themes</h2>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                {THEME_PRESET_MAP[preset]?.name} ·{' '}
                                {mode === 'system' ? `System (${resolvedScheme})` : resolvedScheme}
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                            Switch between Light, Dark, or System mode, hover any theme to preview it live on
                            the screen below, or click to apply it across your workspace.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleReset}
                    disabled={isDefaultState}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors shrink-0 self-start sm:self-auto"
                >
                    <RestartAltOutlinedIcon sx={{ fontSize: 16 }} />
                    Reset to Default
                </button>
            </section>

            {/* Mode Controls + Live Preview Screen */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* Color Mode Selector */}
                <section className="theme-exempt xl:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
                    <div>
                        <h3 className="text-sm font-bold text-slate-900">Color Mode</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Choose how base light or dark polarity behaves across adaptive themes.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-2.5">
                        {MODE_OPTIONS.map((opt) => {
                            const isSelected = mode === opt.id;
                            return (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => handleSelectMode(opt.id)}
                                    onMouseEnter={() => setHoveredMode(opt.id)}
                                    onMouseLeave={() => setHoveredMode(null)}
                                    className={`w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                                        isSelected
                                            ? `${activeBorderRing} bg-slate-50`
                                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/70'
                                    }`}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div
                                            className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${
                                                isSelected
                                                    ? `${headerIconClass}`
                                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                            }`}
                                        >
                                            {opt.icon}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                                <span>{opt.label}</span>
                                                {opt.id === 'system' && (
                                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 capitalize">
                                                        OS: {systemScheme}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 truncate">
                                                {opt.description}
                                            </p>
                                        </div>
                                    </div>

                                    {isSelected && (
                                        <CheckCircleIcon
                                            className={`${activeBadgeText} shrink-0`}
                                            sx={{ fontSize: 19 }}
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </section>

                {/* Live Preview Screen */}
                <section className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Interactive Preview Screen</h3>
                            <p className="text-xs text-slate-500">
                                Hover over any mode or theme card to inspect it before applying.
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                            <AutoAwesomeOutlinedIcon sx={{ fontSize: 14 }} />
                            {hoveredPreset || hoveredMode ? 'Hover Preview' : 'Live Sync'}
                        </span>
                    </div>

                    <ThemePreviewScreen
                        presetDef={previewTarget.presetDef}
                        palette={previewTarget.palette}
                        modeSummary={previewTarget.modeSummary}
                        isLiveActive={previewTarget.isLiveActive}
                    />
                </section>
            </div>

            {/* Curated Modern SaaS Themes Grid */}
            <section className="theme-exempt bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 className="text-base font-extrabold text-slate-900">Modern SaaS Themes</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Pick from Restro Default or 9 curated appearance themes tailored for modern
                            workspaces.
                        </p>
                    </div>
                    <span className="text-xs font-semibold text-slate-500">
                        {THEME_PRESETS.length} themes available
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {THEME_PRESETS.map((item) => {
                        const isSelected = preset === item.id;
                        const cardScheme: ResolvedColorScheme =
                            item.polarity === 'adaptive' ? resolvedScheme : item.polarity;
                        const cardPalette = resolveThemePalette(item.id, cardScheme);

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => handleSelectPreset(item.id)}
                                onMouseEnter={() => setHoveredPreset(item.id)}
                                onMouseLeave={() => setHoveredPreset(null)}
                                className={`group text-left rounded-2xl border p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                                    isSelected
                                        ? `${activeBorderRing} bg-slate-50/80 shadow-sm`
                                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                                }`}
                            >
                                {/* Mini Visual Swatch Header */}
                                <div
                                    className="h-16 rounded-xl border p-2 flex items-center justify-between gap-2 overflow-hidden relative"
                                    style={{
                                        background: cardPalette.canvasBackground || cardPalette.canvas,
                                        borderColor: cardPalette.border,
                                        boxShadow: cardPalette.glowShadow || undefined,
                                    }}
                                >
                                    {/* Mini Sidebar Strip */}
                                    <div
                                        className="w-7 h-full rounded-lg p-1 flex flex-col gap-1 shrink-0"
                                        style={{ backgroundColor: cardPalette.sidebar }}
                                    >
                                        <span
                                            className="w-full h-1.5 rounded-sm block"
                                            style={{ backgroundColor: cardPalette.accent }}
                                        />
                                        <span className="w-3/4 h-1 rounded-sm bg-white/30 block" />
                                        <span className="w-4/5 h-1 rounded-sm bg-white/20 block" />
                                    </div>

                                    {/* Mini Card Preview Inside Swatch */}
                                    <div
                                        className="flex-1 h-full rounded-lg border px-2 py-1.5 flex flex-col justify-between"
                                        style={{
                                            backgroundColor: cardPalette.surface,
                                            borderColor: cardPalette.border,
                                            backdropFilter: cardPalette.blurPx
                                                ? `blur(${cardPalette.blurPx}px)`
                                                : undefined,
                                        }}
                                    >
                                        <div className="flex items-center justify-between gap-1">
                                            <span
                                                className="w-10 h-1.5 rounded-full block"
                                                style={{ backgroundColor: cardPalette.textPrimary }}
                                            />
                                            <span
                                                className="w-3 h-3 rounded-full block"
                                                style={{
                                                    backgroundColor: cardPalette.accentSecondary,
                                                }}
                                            />
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <span
                                                className="h-2.5 w-8 rounded block"
                                                style={{ backgroundColor: cardPalette.accent }}
                                            />
                                            <span
                                                className="h-2.5 flex-1 rounded block"
                                                style={{
                                                    backgroundColor: cardPalette.surfaceMuted,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Metadata */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-1.5 min-w-0">
                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                                                {item.badgeLabel}
                                            </span>
                                            <span className="text-sm font-bold text-slate-900 truncate">
                                                {item.name}
                                            </span>
                                        </div>
                                        {isSelected && (
                                            <CheckCircleIcon
                                                className={`${activeBadgeText} shrink-0`}
                                                sx={{ fontSize: 17 }}
                                            />
                                        )}
                                    </div>

                                    <p className="text-xs text-slate-500 line-clamp-2 min-h-[2rem]">
                                        {item.visualStyle}
                                    </p>

                                    <div className="flex items-center justify-between pt-1">
                                        <div className="flex items-center gap-1">
                                            {[
                                                cardPalette.canvas,
                                                cardPalette.surface,
                                                cardPalette.accent,
                                                cardPalette.accentSecondary,
                                            ].map((hex, idx) => (
                                                <span
                                                    key={idx}
                                                    className="w-3.5 h-3.5 rounded-full border border-slate-300/60"
                                                    style={{ backgroundColor: hex }}
                                                />
                                            ))}
                                        </div>
                                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                            {item.polarity === 'adaptive' ? 'Light / Dark' : item.polarity}
                                        </span>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </section>
        </div>
    );
};

export default AppearanceSettingsPanel;
