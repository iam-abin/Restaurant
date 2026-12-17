import { SxProps, Theme } from '@mui/material';

/**
 * Shared theme-aware outlined indigo action button styling supporting light and dark modes.
 */
export const indigoOutlinedBtnSx = (extra?: SxProps<Theme>): SxProps<Theme> => ({
    textTransform: 'none',
    fontWeight: 600,
    borderRadius: '10px',
    borderColor: (theme: Theme) => (theme.palette.mode === 'dark' ? 'rgba(129, 140, 248, 0.4)' : '#c7d2fe'),
    color: (theme: Theme) => (theme.palette.mode === 'dark' ? '#a5b4fc' : '#4338ca'),
    '&:hover': {
        borderColor: (theme: Theme) => (theme.palette.mode === 'dark' ? '#818cf8' : '#4f46e5'),
        backgroundColor: (theme: Theme) =>
            theme.palette.mode === 'dark' ? 'rgba(99, 102, 241, 0.18)' : '#eef2ff',
    },
    ...(extra as object),
});

/**
 * Shared theme-aware subtle indigo Avatar styling for light and dark modes.
 */
export const indigoAvatarSx = (size: number, borderRadius?: string, fontSize?: string): SxProps<Theme> => ({
    width: size,
    height: size,
    bgcolor: (theme: Theme) => (theme.palette.mode === 'dark' ? 'rgba(99, 102, 241, 0.2)' : '#eef2ff'),
    color: (theme: Theme) => (theme.palette.mode === 'dark' ? '#a5b4fc' : '#4338ca'),
    ...(borderRadius ? { borderRadius } : {}),
    ...(fontSize ? { fontWeight: 700, fontSize } : {}),
});
