import React from 'react';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import { IThemePalette, IThemePresetDefinition } from '../../constants';

interface ThemePreviewScreenProps {
    presetDef: IThemePresetDefinition;
    palette: IThemePalette;
    modeSummary: string;
    isLiveActive: boolean;
}

const CHART_BAR_HEIGHTS = [42, 68, 54, 86, 72, 95];

const ThemePreviewScreen: React.FC<ThemePreviewScreenProps> = ({
    presetDef,
    palette,
    modeSummary,
    isLiveActive,
}) => {
    const surfaceStyle: React.CSSProperties = {
        backgroundColor: palette.surface,
        borderColor: palette.border,
        boxShadow: palette.glowShadow || undefined,
        backdropFilter: palette.blurPx ? `blur(${palette.blurPx}px)` : undefined,
        WebkitBackdropFilter: palette.blurPx ? `blur(${palette.blurPx}px)` : undefined,
    };

    return (
        <div
            className="theme-preview-screen rounded-2xl border overflow-hidden shadow-lg"
            style={{
                borderColor: palette.border,
                background: palette.canvasBackground || palette.canvas,
                boxShadow: palette.glowShadow || '0 14px 30px -12px rgba(15, 23, 42, 0.28)',
            }}
        >
            {/* Browser / Window Top Chrome */}
            <div
                className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b"
                style={{
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    backdropFilter: palette.blurPx ? `blur(${palette.blurPx}px)` : undefined,
                }}
            >
                <div className="flex items-center gap-1.5 shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                </div>

                <div
                    className="px-3 py-1 rounded-lg text-[10px] font-medium truncate max-w-[180px] border"
                    style={{
                        backgroundColor: palette.surfaceMuted,
                        color: palette.textSecondary,
                        borderColor: palette.border,
                    }}
                >
                    restro.app/portal
                </div>

                <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                    style={{
                        backgroundColor: palette.surfaceMuted,
                        color: palette.accent,
                        border: `1px solid ${palette.border}`,
                    }}
                >
                    {isLiveActive ? (
                        <CheckCircleOutlinedIcon sx={{ fontSize: 12 }} />
                    ) : (
                        <VisibilityOutlinedIcon sx={{ fontSize: 12 }} />
                    )}
                    {isLiveActive ? `Active · ${presetDef.name}` : `Preview · ${presetDef.name}`}
                </span>
            </div>

            {/* Miniature App Viewport */}
            <div
                className="flex min-h-[250px] sm:min-h-[268px]"
                style={{
                    background: palette.canvasBackground || palette.canvas,
                }}
            >
                {/* Mini Left Sidebar */}
                <div
                    className="w-28 sm:w-32 shrink-0 p-2.5 flex flex-col justify-between border-r"
                    style={{
                        backgroundColor: palette.sidebar,
                        borderColor: palette.border,
                        backdropFilter: palette.blurPx ? `blur(${palette.blurPx}px)` : undefined,
                    }}
                >
                    <div className="space-y-2.5">
                        <div className="flex items-center gap-2 px-1 py-0.5">
                            <span
                                className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-extrabold shrink-0"
                                style={{
                                    backgroundColor: palette.accent,
                                    color: palette.accentContrast,
                                }}
                            >
                                R
                            </span>
                            <span className="text-[11px] font-bold tracking-tight text-white truncate">
                                Restro
                            </span>
                        </div>

                        <div className="space-y-1">
                            <div
                                className="px-2 py-1.5 rounded-lg text-[10px] font-semibold truncate"
                                style={{
                                    backgroundColor: palette.accent,
                                    color: palette.accentContrast,
                                }}
                            >
                                Dashboard
                            </div>
                            {['Orders', 'Menu', 'Reports', 'Settings'].map((item, idx) => (
                                <div
                                    key={item}
                                    className="px-2 py-1 rounded-lg text-[10px] font-medium truncate"
                                    style={{
                                        color: idx === 3 ? '#ffffff' : 'rgba(226, 232, 240, 0.72)',
                                        backgroundColor:
                                            idx === 3 ? 'rgba(255, 255, 255, 0.12)' : 'transparent',
                                    }}
                                >
                                    {item}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div
                        className="p-2 rounded-lg text-[9px] font-medium truncate"
                        style={{
                            backgroundColor: 'rgba(255, 255, 255, 0.08)',
                            color: 'rgba(241, 245, 249, 0.85)',
                        }}
                    >
                        {modeSummary}
                    </div>
                </div>

                {/* Mini Main Content */}
                <div className="flex-1 p-3 sm:p-4 space-y-3 min-w-0">
                    {/* Mini Header Bar */}
                    <div
                        className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
                        style={surfaceStyle}
                    >
                        <div className="min-w-0">
                            <p
                                className="text-xs font-extrabold truncate"
                                style={{ color: palette.textPrimary }}
                            >
                                Live Workspace Preview
                            </p>
                            <p className="text-[10px] truncate" style={{ color: palette.textSecondary }}>
                                {presetDef.visualStyle}
                            </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                            <span
                                className="px-2 py-1 rounded-lg text-[10px] font-semibold"
                                style={{
                                    backgroundColor: palette.surfaceMuted,
                                    color: palette.textSecondary,
                                }}
                            >
                                Today
                            </span>
                            <span
                                className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold"
                                style={{
                                    backgroundColor: palette.accentSecondary,
                                    color: palette.accentContrast,
                                }}
                            >
                                A
                            </span>
                        </div>
                    </div>

                    {/* Mini KPI Cards */}
                    <div className="grid grid-cols-3 gap-2">
                        {[
                            { label: 'Revenue', value: '₹48.2K', tag: '+14%' },
                            { label: 'Orders', value: '142', tag: 'Live' },
                            { label: 'Rating', value: '4.9 ★', tag: 'Top' },
                        ].map((stat, idx) => (
                            <div
                                key={stat.label}
                                className="rounded-xl border p-2.5 space-y-1"
                                style={surfaceStyle}
                            >
                                <div className="flex items-center justify-between gap-1">
                                    <span
                                        className="text-[9px] font-semibold uppercase tracking-wider truncate"
                                        style={{ color: palette.textSecondary }}
                                    >
                                        {stat.label}
                                    </span>
                                    <span
                                        className="text-[9px] font-bold px-1.5 py-0.2 rounded-full"
                                        style={{
                                            backgroundColor: palette.surfaceMuted,
                                            color: idx === 0 ? palette.accentSecondary : palette.accent,
                                        }}
                                    >
                                        {stat.tag}
                                    </span>
                                </div>
                                <p
                                    className="text-xs sm:text-sm font-extrabold"
                                    style={{ color: palette.textPrimary }}
                                >
                                    {stat.value}
                                </p>
                            </div>
                        ))}
                    </div>

                    {/* Mini Chart + Action Card */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="rounded-xl border p-2.5" style={surfaceStyle}>
                            <div className="flex items-center justify-between mb-2">
                                <span
                                    className="text-[10px] font-bold"
                                    style={{ color: palette.textPrimary }}
                                >
                                    Weekly Velocity
                                </span>
                                <span
                                    className="text-[9px] font-semibold"
                                    style={{ color: palette.accentSecondary }}
                                >
                                    +18.4%
                                </span>
                            </div>
                            <div className="h-12 flex items-end gap-1.5">
                                {CHART_BAR_HEIGHTS.map((heightPct, index) => (
                                    <div
                                        key={index}
                                        className="flex-1 rounded-t-md"
                                        style={{
                                            height: `${heightPct}%`,
                                            backgroundColor:
                                                index % 2 === 0 ? palette.accent : palette.accentSecondary,
                                            opacity: index === 5 ? 1 : 0.78,
                                        }}
                                    />
                                ))}
                            </div>
                        </div>

                        <div
                            className="rounded-xl border p-2.5 flex flex-col justify-between gap-2"
                            style={surfaceStyle}
                        >
                            <div>
                                <div className="flex items-center justify-between gap-1">
                                    <span
                                        className="text-[10px] font-bold truncate"
                                        style={{ color: palette.textPrimary }}
                                    >
                                        Order #9F4A12
                                    </span>
                                    <span
                                        className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full"
                                        style={{
                                            backgroundColor: palette.surfaceMuted,
                                            color: palette.accentSecondary,
                                        }}
                                    >
                                        Confirmed
                                    </span>
                                </div>
                                <p
                                    className="text-[10px] mt-1 truncate"
                                    style={{ color: palette.textSecondary }}
                                >
                                    Margherita × 2 · Stripe Paid
                                </p>
                            </div>

                            <div className="flex items-center gap-1.5">
                                <span
                                    className="flex-1 text-center py-1 rounded-lg text-[10px] font-bold"
                                    style={{
                                        backgroundColor: palette.accent,
                                        color: palette.accentContrast,
                                    }}
                                >
                                    Primary Action
                                </span>
                                <span
                                    className="px-2 py-1 rounded-lg text-[10px] font-semibold border"
                                    style={{
                                        backgroundColor: palette.surfaceMuted,
                                        color: palette.textPrimary,
                                        borderColor: palette.border,
                                    }}
                                >
                                    Details
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ThemePreviewScreen;
