import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createTheme, ThemeProvider } from '@mui/material/styles';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'restro-theme';

interface ThemeContextValue {
    mode: ThemeMode;
    isDark: boolean;
    toggleTheme: () => void;
    setMode: (mode: ThemeMode) => void;
}

const ThemeModeContext = createContext<ThemeContextValue | undefined>(undefined);

const applyThemeToDocument = (mode: ThemeMode): void => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    root.style.colorScheme = mode;
};

const getInitialThemeMode = (): ThemeMode => {
    if (typeof window === 'undefined') return 'light';
    try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'dark' || stored === 'light') {
            applyThemeToDocument(stored);
            return stored;
        }
        const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
        const resolved: ThemeMode = prefersDark ? 'dark' : 'light';
        applyThemeToDocument(resolved);
        return resolved;
    } catch {
        return 'light';
    }
};

export const ThemeModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [mode, setModeState] = useState<ThemeMode>(getInitialThemeMode);

    useEffect(() => {
        applyThemeToDocument(mode);
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, mode);
        } catch {
            // Ignore storage access errors
        }
    }, [mode]);

    const muiTheme = useMemo(
        () =>
            createTheme({
                palette: {
                    mode,
                    primary: {
                        main: mode === 'dark' ? '#818cf8' : '#4f46e5',
                    },
                    ...(mode === 'dark'
                        ? {
                              background: {
                                  default: '#020617',
                                  paper: '#0f172a',
                              },
                              text: {
                                  primary: '#f1f5f9',
                                  secondary: '#94a3b8',
                              },
                              divider: 'rgba(148, 163, 184, 0.16)',
                          }
                        : {}),
                },
                components: {
                    MuiPaper: {
                        styleOverrides: {
                            root: ({ theme }) =>
                                theme.palette.mode === 'dark'
                                    ? {
                                          backgroundImage: 'none',
                                          borderColor: 'rgba(148, 163, 184, 0.16)',
                                      }
                                    : {},
                        },
                    },
                },
            }),
        [mode],
    );

    const value = useMemo<ThemeContextValue>(
        () => ({
            mode,
            isDark: mode === 'dark',
            toggleTheme: () => setModeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
            setMode: (nextMode: ThemeMode) => setModeState(nextMode),
        }),
        [mode],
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
