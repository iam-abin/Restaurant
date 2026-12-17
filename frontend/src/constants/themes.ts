export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedColorScheme = 'light' | 'dark';

export type ThemePresetId =
    | 'default'
    | 'oled'
    | 'midnight'
    | 'nord'
    | 'dracula'
    | 'cyberpunk'
    | 'glassmorphism'
    | 'aurora'
    | 'mocha'
    | 'monochrome';

export interface IThemePalette {
    scheme: ResolvedColorScheme;
    canvas: string;
    canvasBackground?: string;
    surface: string;
    surfaceMuted: string;
    sidebar: string;
    textPrimary: string;
    textSecondary: string;
    accent: string;
    accentContrast: string;
    accentSecondary: string;
    border: string;
    blurPx?: number;
    glowShadow?: string;
}

export interface IThemePresetDefinition {
    id: ThemePresetId;
    order?: number;
    name: string;
    visualStyle: string;
    polarity: 'light' | 'dark' | 'adaptive';
    badgeLabel: string;
    palettes: {
        light?: IThemePalette;
        dark?: IThemePalette;
    };
}

export const THEME_PRESETS: IThemePresetDefinition[] = [
    {
        id: 'default',
        name: 'Restro Default',
        visualStyle: 'Balanced slate & indigo clarity',
        polarity: 'adaptive',
        badgeLabel: 'Default',
        palettes: {
            light: {
                scheme: 'light',
                canvas: '#f8fafc',
                surface: '#ffffff',
                surfaceMuted: '#f1f5f9',
                sidebar: '#020617',
                textPrimary: '#0f172a',
                textSecondary: '#64748b',
                accent: '#4f46e5',
                accentContrast: '#ffffff',
                accentSecondary: '#10b981',
                border: 'rgba(203, 213, 225, 0.85)',
            },
            dark: {
                scheme: 'dark',
                canvas: '#020617',
                surface: '#0f172a',
                surfaceMuted: '#1e293b',
                sidebar: '#020617',
                textPrimary: '#f1f5f9',
                textSecondary: '#94a3b8',
                accent: '#818cf8',
                accentContrast: '#0f172a',
                accentSecondary: '#34d399',
                border: 'rgba(148, 163, 184, 0.22)',
            },
        },
    },
    {
        id: 'oled',
        order: 1,
        name: 'OLED',
        visualStyle: 'Pure black, high contrast',
        polarity: 'dark',
        badgeLabel: '01',
        palettes: {
            dark: {
                scheme: 'dark',
                canvas: '#000000',
                surface: '#09090b',
                surfaceMuted: '#141418',
                sidebar: '#000000',
                textPrimary: '#fafafa',
                textSecondary: '#a1a1aa',
                accent: '#3b82f6',
                accentContrast: '#ffffff',
                accentSecondary: '#22c55e',
                border: 'rgba(255, 255, 255, 0.18)',
            },
        },
    },
    {
        id: 'midnight',
        order: 2,
        name: 'Midnight',
        visualStyle: 'Deep navy and blue',
        polarity: 'dark',
        badgeLabel: '02',
        palettes: {
            dark: {
                scheme: 'dark',
                canvas: '#060d1f',
                surface: '#0c1733',
                surfaceMuted: '#132347',
                sidebar: '#040917',
                textPrimary: '#e2ecff',
                textSecondary: '#8fa8d6',
                accent: '#38bdf8',
                accentContrast: '#041225',
                accentSecondary: '#6366f1',
                border: 'rgba(56, 189, 248, 0.22)',
            },
        },
    },
    {
        id: 'nord',
        order: 3,
        name: 'Nord',
        visualStyle: 'Arctic blue and cool grey',
        polarity: 'dark',
        badgeLabel: '03',
        palettes: {
            dark: {
                scheme: 'dark',
                canvas: '#242933',
                surface: '#2e3440',
                surfaceMuted: '#3b4252',
                sidebar: '#1e222a',
                textPrimary: '#eceff4',
                textSecondary: '#d8dee9',
                accent: '#88c0d0',
                accentContrast: '#1e222a',
                accentSecondary: '#81a1c1',
                border: 'rgba(136, 192, 208, 0.24)',
            },
        },
    },
    {
        id: 'dracula',
        order: 4,
        name: 'Dracula',
        visualStyle: 'Dark purple and vibrant accents',
        polarity: 'dark',
        badgeLabel: '04',
        palettes: {
            dark: {
                scheme: 'dark',
                canvas: '#1e1f29',
                surface: '#282a36',
                surfaceMuted: '#343746',
                sidebar: '#171821',
                textPrimary: '#f8f8f2',
                textSecondary: '#bd93f9',
                accent: '#ff79c6',
                accentContrast: '#1e1f29',
                accentSecondary: '#50fa7b',
                border: 'rgba(189, 147, 249, 0.26)',
            },
        },
    },
    {
        id: 'cyberpunk',
        order: 5,
        name: 'Cyberpunk',
        visualStyle: 'Neon and futuristic',
        polarity: 'dark',
        badgeLabel: '05',
        palettes: {
            dark: {
                scheme: 'dark',
                canvas: '#090314',
                canvasBackground:
                    'radial-gradient(circle at 12% 18%, rgba(255, 0, 127, 0.14), transparent 42%), radial-gradient(circle at 86% 12%, rgba(0, 245, 212, 0.12), transparent 40%), #090314',
                surface: '#120624',
                surfaceMuted: '#1f0b3d',
                sidebar: '#06010d',
                textPrimary: '#fef08a',
                textSecondary: '#e879f9',
                accent: '#00f5d4',
                accentContrast: '#06010d',
                accentSecondary: '#ff007f',
                border: 'rgba(0, 245, 212, 0.34)',
                glowShadow: '0 0 22px rgba(0, 245, 212, 0.12)',
            },
        },
    },
    {
        id: 'glassmorphism',
        order: 6,
        name: 'Glassmorphism',
        visualStyle: 'Translucent surfaces and blurred backgrounds',
        polarity: 'adaptive',
        badgeLabel: '06',
        palettes: {
            light: {
                scheme: 'light',
                canvas: '#e9eefc',
                canvasBackground: 'linear-gradient(135deg, #e0e7ff 0%, #ecfeff 48%, #fce7f3 100%)',
                surface: 'rgba(255, 255, 255, 0.72)',
                surfaceMuted: 'rgba(255, 255, 255, 0.5)',
                sidebar: 'rgba(15, 23, 42, 0.82)',
                textPrimary: '#0f172a',
                textSecondary: '#475569',
                accent: '#6366f1',
                accentContrast: '#ffffff',
                accentSecondary: '#ec4899',
                border: 'rgba(255, 255, 255, 0.75)',
                blurPx: 14,
            },
            dark: {
                scheme: 'dark',
                canvas: '#0b1120',
                canvasBackground: 'linear-gradient(135deg, #0b1120 0%, #1e1b4b 52%, #0f172a 100%)',
                surface: 'rgba(15, 23, 42, 0.68)',
                surfaceMuted: 'rgba(30, 41, 59, 0.56)',
                sidebar: 'rgba(2, 6, 23, 0.8)',
                textPrimary: '#f8fafc',
                textSecondary: '#cbd5e1',
                accent: '#818cf8',
                accentContrast: '#0b1120',
                accentSecondary: '#38bdf8',
                border: 'rgba(255, 255, 255, 0.16)',
                blurPx: 14,
            },
        },
    },
    {
        id: 'aurora',
        order: 7,
        name: 'Aurora',
        visualStyle: 'Gradient-inspired green, purple and blue',
        polarity: 'adaptive',
        badgeLabel: '07',
        palettes: {
            light: {
                scheme: 'light',
                canvas: '#eefcf7',
                canvasBackground: 'linear-gradient(135deg, #ecfdf5 0%, #e0f2fe 48%, #f3e8ff 100%)',
                surface: 'rgba(255, 255, 255, 0.9)',
                surfaceMuted: 'rgba(236, 253, 245, 0.82)',
                sidebar: '#0b132b',
                textPrimary: '#0f172a',
                textSecondary: '#475569',
                accent: '#10b981',
                accentContrast: '#ffffff',
                accentSecondary: '#8b5cf6',
                border: 'rgba(139, 92, 246, 0.24)',
            },
            dark: {
                scheme: 'dark',
                canvas: '#07131e',
                canvasBackground: 'linear-gradient(135deg, #04161e 0%, #131130 50%, #071b24 100%)',
                surface: 'rgba(13, 24, 43, 0.88)',
                surfaceMuted: 'rgba(20, 39, 64, 0.78)',
                sidebar: '#040b16',
                textPrimary: '#ecfeff',
                textSecondary: '#99f6e4',
                accent: '#34d399',
                accentContrast: '#04161e',
                accentSecondary: '#a78bfa',
                border: 'rgba(52, 211, 153, 0.26)',
            },
        },
    },
    {
        id: 'mocha',
        order: 8,
        name: 'Mocha',
        visualStyle: 'Warm coffee and chocolate tones',
        polarity: 'dark',
        badgeLabel: '08',
        palettes: {
            dark: {
                scheme: 'dark',
                canvas: '#18110e',
                surface: '#241a15',
                surfaceMuted: '#32241d',
                sidebar: '#110b09',
                textPrimary: '#f5ebe0',
                textSecondary: '#cbb29c',
                accent: '#d4a373',
                accentContrast: '#18110e',
                accentSecondary: '#e07a5f',
                border: 'rgba(212, 163, 115, 0.24)',
            },
        },
    },
    {
        id: 'monochrome',
        order: 9,
        name: 'Monochrome',
        visualStyle: 'Minimal black, white and grey',
        polarity: 'adaptive',
        badgeLabel: '09',
        palettes: {
            light: {
                scheme: 'light',
                canvas: '#fafafa',
                surface: '#ffffff',
                surfaceMuted: '#f4f4f5',
                sidebar: '#09090b',
                textPrimary: '#09090b',
                textSecondary: '#52525b',
                accent: '#18181b',
                accentContrast: '#ffffff',
                accentSecondary: '#71717a',
                border: 'rgba(24, 24, 27, 0.16)',
            },
            dark: {
                scheme: 'dark',
                canvas: '#09090b',
                surface: '#141416',
                surfaceMuted: '#222226',
                sidebar: '#000000',
                textPrimary: '#fafafa',
                textSecondary: '#a1a1aa',
                accent: '#f4f4f5',
                accentContrast: '#09090b',
                accentSecondary: '#a1a1aa',
                border: 'rgba(255, 255, 255, 0.18)',
            },
        },
    },
];

export const THEME_PRESET_MAP: Record<ThemePresetId, IThemePresetDefinition> = THEME_PRESETS.reduce(
    (acc, preset) => {
        acc[preset.id] = preset;
        return acc;
    },
    {} as Record<ThemePresetId, IThemePresetDefinition>,
);

export const isThemePresetId = (value: string | null | undefined): value is ThemePresetId =>
    Boolean(value && Object.prototype.hasOwnProperty.call(THEME_PRESET_MAP, value));

export const resolveThemePalette = (
    presetId: ThemePresetId,
    resolvedScheme: ResolvedColorScheme,
): IThemePalette => {
    const preset = THEME_PRESET_MAP[presetId] ?? THEME_PRESET_MAP.default;
    if (resolvedScheme === 'dark') {
        return preset.palettes.dark ?? preset.palettes.light!;
    }
    return preset.palettes.light ?? preset.palettes.dark!;
};
