import { LineChart } from '@mui/x-charts/LineChart';
import { getNextPowerOfTen } from '../../utils';
import { months } from '../../constants';

type LineGraphProps = {
    countRestaurantsByMonthArray: number[];
    countProfilesByMonthArray: number[];
};

export const LineGraph: React.FC<LineGraphProps> = ({
    countRestaurantsByMonthArray,
    countProfilesByMonthArray,
}) => {
    // To find maximum value in the y axis and its nearest 10's power
    const restaurantsTensPower: number[] = [getNextPowerOfTen(Math.max(...countRestaurantsByMonthArray))];
    const profilesTensPower: number[] = [getNextPowerOfTen(Math.max(...countProfilesByMonthArray))];
    const maxValue = Math.max(...restaurantsTensPower, ...profilesTensPower);

    return (
        <LineChart
            height={420}
            grid={{ horizontal: true }}
            series={[
                {
                    data: countRestaurantsByMonthArray,
                    label: 'Restaurants',
                    color: '#10b981',
                    curve: 'monotoneX',
                },
                {
                    data: countProfilesByMonthArray,
                    label: 'Customers',
                    color: '#4f46e5',
                    curve: 'monotoneX',
                },
            ]}
            xAxis={[{ scaleType: 'point', data: months, label: 'Months' }]}
            yAxis={[
                {
                    position: 'left',
                    label: 'Account creation count',
                    min: 0,
                    max: maxValue,
                },
            ]}
        />
    );
};

export default LineGraph;
