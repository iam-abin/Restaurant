import { Card, CardContent, Box, Skeleton } from '@mui/material';

const OrderCardSkelton: React.FC = () => {
    return (
        <Card
            sx={{
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                alignItems: 'center',
                width: '100%',
            }}
        >
            <Skeleton
                variant="rectangular"
                sx={{
                    width: { xs: '100%', sm: 120 },
                    height: { xs: 200, sm: 120 },
                    borderRadius: 2,
                    margin: 2,
                    flexShrink: 0,
                }}
            />
            <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, width: '100%' }}>
                <CardContent>
                    <Skeleton variant="text" width="40%" height={28} />
                    <Skeleton variant="text" width="75%" height={20} sx={{ mt: 1 }} />
                    <Skeleton variant="text" width="28%" height={20} sx={{ mt: 1 }} />
                    <Skeleton
                        variant="rounded"
                        width={96}
                        height={24}
                        sx={{ mt: 1, borderRadius: '999px' }}
                    />
                </CardContent>
            </Box>
            <Box sx={{ padding: 2, flexShrink: 0 }}>
                <Skeleton variant="rounded" width={116} height={36} sx={{ borderRadius: '8px' }} />
            </Box>
        </Card>
    );
};

export default OrderCardSkelton;
