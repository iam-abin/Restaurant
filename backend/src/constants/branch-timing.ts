import { DAYS_OF_WEEK, DayOfWeek, IDayTiming } from '../types';

export const DEFAULT_OPEN_TIME = '09:00';
export const DEFAULT_CLOSE_TIME = '22:00';
export const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const DEFAULT_WEEKLY_TIMING: readonly IDayTiming[] = DAYS_OF_WEEK.map((day) => ({
    day,
    isOpen: true,
    openTime: DEFAULT_OPEN_TIME,
    closeTime: DEFAULT_CLOSE_TIME,
}));

export const JS_DAY_INDEX_TO_DAY: readonly DayOfWeek[] = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
];
