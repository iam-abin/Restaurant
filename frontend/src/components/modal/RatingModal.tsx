import { Button } from '@mui/material';
import StarOutlineRoundedIcon from '@mui/icons-material/StarOutlineRounded';
import StarRating from '../rating/StarRating';
import AppDialog from '../common/AppDialog';

interface IRatingModalProps {
    isModalOpen: boolean;
    closeRatingModal: () => void;
    myRating: number;
    handleRatingChange: (event: React.SyntheticEvent<Element, Event>, value: number | null) => Promise<void>;
}

const RATING_LABELS: Record<number, string> = {
    1: 'Needs improvement',
    2: 'Below expectations',
    3: 'Good experience',
    4: 'Great food & service',
    5: 'Outstanding!',
};

const RatingModal: React.FC<IRatingModalProps> = ({
    isModalOpen,
    closeRatingModal,
    myRating,
    handleRatingChange,
}) => {
    const roundedScore = Math.round(myRating || 0);
    const labelText = RATING_LABELS[roundedScore] || 'Tap a star to leave your rating';

    return (
        <AppDialog
            open={isModalOpen}
            onClose={closeRatingModal}
            maxWidth="xs"
            accent="amber"
            icon={<StarOutlineRoundedIcon fontSize="small" />}
            title="Rate This Restaurant"
            subtitle="Your feedback helps other diners discover great spots"
            actions={
                <Button
                    variant="contained"
                    onClick={closeRatingModal}
                    sx={{
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '10px',
                        px: 2.5,
                        backgroundColor: '#f59e0b',
                        color: '#0f172a',
                        '&:hover': { backgroundColor: '#d97706', color: '#ffffff' },
                    }}
                >
                    Done
                </Button>
            }
        >
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 flex flex-col items-center text-center gap-3">
                <StarRating
                    ratingValue={myRating}
                    isReadOnly={false}
                    handleRatingChange={handleRatingChange}
                />
                <div className="space-y-0.5">
                    <p className="text-sm font-bold text-slate-900">{labelText}</p>
                    {roundedScore > 0 && (
                        <p className="text-xs text-slate-500">Selected rating: {myRating} / 5 stars</p>
                    )}
                </div>
            </div>
        </AppDialog>
    );
};

export default RatingModal;
