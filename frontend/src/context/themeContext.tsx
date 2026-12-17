import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import {
    isThemePresetId,
    IThemePalette,
    ResolvedColorScheme,
    resolveThemePalette,
    THEME_PRESET_MAP,
    ThemeMode,
    ThemePresetId,
} from '../constants';

const THEME_STORAGE_KEY = 'restro-theme';
const THEME_PRESET_STORAGE_KEY = 'restro-theme-preset';

interface ThemeContextValue {
    mode: ThemeMode;
    resolvedScheme: ResolvedColorScheme;
    systemScheme: ResolvedColorScheme;
    preset: ThemePresetId;
    activePalette: IThemePalette;
    isDark: boolean;
    toggleTheme: () => void;
    setMode: (mode: ThemeMode) => void;
    setPreset: (preset: ThemePresetId) => void;
    resetTheme: () => void;
}

const ThemeModeContext = createContext<ThemeContextValue | undefined>(undefined);

const detectSystemScheme = (): ResolvedColorScheme => {
    if (typeof window === 'undefined' || !window.matchMedia) return 'light';
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

const getInitialMode = (): ThemeMode => {
    if (typeof window === 'undefined') return 'system';
    try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'light' || stored === 'dark' || stored === 'system') {
            return stored;
        }
        return 'system';
    } catch {
        return 'system';
    }
};

const getInitialPreset = (): ThemePresetId => {
    if (typeof window === 'undefined') return 'default';
    try {
        const stored = window.localStorage.getItem(THEME_PRESET_STORAGE_KEY);
        return isThemePresetId(stored) ? stored : 'default';
    } catch {
        return 'default';
    }
};

const resolveEffectiveScheme = (
    mode: ThemeMode,
    systemScheme: ResolvedColorScheme,
    preset: ThemePresetId,
): ResolvedColorScheme => {
    const presetPolarity = THEME_PRESET_MAP[preset]?.polarity ?? 'adaptive';
    if (presetPolarity === 'dark') return 'dark';
    if (presetPolarity === 'light') return 'light';
    return mode === 'system' ? systemScheme : mode;
};

const applyThemeToDocument = (
    scheme: ResolvedColorScheme,
    preset: ThemePresetId,
    palette: IThemePalette,
): void => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.toggle('dark', scheme === 'dark');
    root.dataset.theme = preset;
    root.style.colorScheme = scheme;

    root.style.setProperty('--app-canvas', palette.canvas);
    root.style.setProperty('--app-canvas-bg', palette.canvasBackground || palette.canvas);
    root.style.setProperty('--app-surface', palette.surface);
    root.style.setProperty('--app-surface-muted', palette.surfaceMuted);
    root.style.setProperty('--app-sidebar', palette.sidebar);
    root.style.setProperty('--app-text-primary', palette.textPrimary);
    root.style.setProperty('--app-text-secondary', palette.textSecondary);
    root.style.setProperty('--app-accent', palette.accent);
    root.style.setProperty('--app-accent-contrast', palette.accentContrast);
    root.style.setProperty('--app-accent-secondary', palette.accentSecondary);
    root.style.setProperty('--app-border', palette.border);
    root.style.setProperty('--app-surface-blur', palette.blurPx ? `${palette.blurPx}px` : '0px');
    root.style.setProperty('--app-glow', palette.glowShadow || 'none');
};

export const ThemeModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [systemScheme, setSystemScheme] = useState<ResolvedColorScheme>(detectSystemScheme);
    const [mode, setModeState] = useState<ThemeMode>(getInitialMode);
    const [preset, setPresetState] = useState<ThemePresetId>(getInitialPreset);

    useEffect(() => {
        if (typeof window === 'undefined' || !window.matchMedia) return;
        const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        const handleChange = (event: MediaQueryListEvent) => {
            setSystemScheme(event.matches ? 'dark' : 'light');
        };
        mediaQuery.addEventListener('change', handleChange);
        return () => mediaQuery.removeEventListener('change', handleChange);
    }, []);

    const resolvedScheme = useMemo(
        () => resolveEffectiveScheme(mode, systemScheme, preset),
        [mode, systemScheme, preset],
    );

    const activePalette = useMemo(
        () => resolveThemePalette(preset, resolvedScheme),
        [preset, resolvedScheme],
    );

    useEffect(() => {
        applyThemeToDocument(resolvedScheme, preset, activePalette);
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, mode);
            window.localStorage.setItem(THEME_PRESET_STORAGE_KEY, preset);
        } catch {
            // Ignore storage access errors
        }
    }, [mode, preset, resolvedScheme, activePalette]);

    const setMode = useCallback(
        (nextMode: ThemeMode) => {
            const targetScheme: ResolvedColorScheme = nextMode === 'system' ? systemScheme : nextMode;
            const currentPolarity = THEME_PRESET_MAP[preset]?.polarity ?? 'adaptive';
            if (currentPolarity !== 'adaptive' && currentPolarity !== targetScheme) {
                setPresetState('default');
            }
            setModeState(nextMode);
        },
        [preset, systemScheme],
    );

    const setPreset = useCallback((nextPreset: ThemePresetId) => {
        const def = THEME_PRESET_MAP[nextPreset] ?? THEME_PRESET_MAP.default;
        setPresetState(nextPreset);
        if (def.polarity === 'dark') {
            setModeState('dark');
        } else if (def.polarity === 'light') {
            setModeState('light');
        }
    }, []);

    const toggleTheme = useCallback(() => {
        const targetMode: ThemeMode = resolvedScheme === 'dark' ? 'light' : 'dark';
        setMode(targetMode);
    }, [resolvedScheme, setMode]);

    const resetTheme = useCallback(() => {
        setPresetState('default');
        setModeState('system');
    }, []);

    const muiTheme = useMemo(
        () =>
            createTheme({
                palette: {
                    mode: resolvedScheme,
                    primary: {
                        main: activePalette.accent,
                        contrastText: activePalette.accentContrast,
                    },
                    secondary: {
                        main: activePalette.accentSecondary,
                    },
                    background: {
                        default: activePalette.canvas,
                        paper:
                            preset === 'glassmorphism'
                                ? resolvedScheme === 'dark'
                                    ? '#0f172a'
                                    : '#ffffff'
                                : activePalette.surface,
                    },
                    text: {
                        primary: activePalette.textPrimary,
                        secondary: activePalette.textSecondary,
                    },
                    divider: activePalette.border,
                },
                components: {
                    MuiPaper: {
                        styleOverrides: {
                            root: ({ theme }) =>
                                theme.palette.mode === 'dark'
                                    ? {
                                          backgroundImage: 'none',
                                          borderColor: activePalette.border,
                                      }
                                    : {},
                        },
                    },
                },
            }),
        [resolvedScheme, activePalette, preset],
    );

    const value = useMemo<ThemeContextValue>(
        () => ({
            mode,
            resolvedScheme,
            systemScheme,
            preset,
            activePalette,
            isDark: resolvedScheme === 'dark',
            toggleTheme,
            setMode,
            setPreset,
            resetTheme,
        }),
        [
            mode,
            resolvedScheme,
            systemScheme,
            preset,
            activePalette,
            toggleTheme,
            setMode,
            setPreset,
            resetTheme,
        ],
    );

    return (
        <ThemeModeContext.Provider value={value}>
            <ThemeProvider theme={muiTheme}>{children}</ThemeProvider>
        </ThemeModeContext.Provider>
    );
};

export const useThemeMode = (): ThemeContextValue => {
    const context = useContext(ThemeModeContext);
    if (!context) {
        throw new Error('useThemeMode must be used within a ThemeModeProvider');
    }
    return context;
};
