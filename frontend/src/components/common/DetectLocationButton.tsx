import { useState } from 'react';
import { CircularProgress } from '@mui/material';
import MyLocationOutlinedIcon from '@mui/icons-material/MyLocationOutlined';
import { detectCurrentLocation, hotToastMessage, IDetectedLocation } from '../../utils';

interface DetectLocationButtonProps {
    onDetected: (location: IDetectedLocation) => void;
    label?: string;
    className?: string;
    disabled?: boolean;
}

const DetectLocationButton: React.FC<DetectLocationButtonProps> = ({
    onDetected,
    label = 'Detect Current Location',
    className = '',
    disabled = false,
}) => {
    const [isDetecting, setIsDetecting] = useState<boolean>(false);

    const handleDetect = async (): Promise<void> => {
        if (isDetecting || disabled) return;
        setIsDetecting(true);
        try {
            const location = await detectCurrentLocation();
            onDetected(location);
            const summary = [location.city, location.country].filter(Boolean).join(', ');
            hotToastMessage(summary ? `Detected location: ${summary}` : 'Location detected', 'success');
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Could not detect current location.', 'error');
        } finally {
            setIsDetecting(false);
        }
    };

    return (
        <button
            type="button"
            onClick={handleDetect}
            disabled={isDetecting || disabled}
            className={
                className ||
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 transition-colors disabled:opacity-60 shrink-0'
            }
        >
            {isDetecting ? (
                <CircularProgress size={13} color="inherit" />
            ) : (
                <MyLocationOutlinedIcon sx={{ fontSize: 15 }} />
            )}
            <span>{isDetecting ? 'Detecting...' : label}</span>
        </button>
    );
};

export default DetectLocationButton;
