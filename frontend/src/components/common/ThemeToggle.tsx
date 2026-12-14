import { Tooltip } from '@mui/material';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import { useThemeMode } from '../../context/themeContext';

interface ThemeToggleProps {
    variant?: 'navbar' | 'header';
}

const ThemeToggle: React.FC<ThemeToggleProps> = ({ variant = 'header' }) => {
    const { isDark, toggleTheme } = useThemeMode();

    const styleClass =
        variant === 'navbar'
            ? 'bg-slate-900/80 border-slate-700 text-slate-200 hover:bg-slate-800 hover:text-amber-300'
            : isDark
              ? 'bg-slate-800/80 border-slate-700 text-amber-300 hover:bg-slate-800'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100';

    return (
        <Tooltip title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
            <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors shrink-0 ${styleClass}`}
            >
                {isDark ? (
                    <LightModeOutlinedIcon sx={{ fontSize: 18 }} />
                ) : (
                    <DarkModeOutlinedIcon sx={{ fontSize: 18 }} />
                )}
            </button>
        </Tooltip>
    );
};

export default ThemeToggle;
