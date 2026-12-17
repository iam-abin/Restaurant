import { BadRequestError } from '../errors';
import { DAYS_OF_WEEK, DayOfWeek, IBranchHoliday, IBranchTimingInfo, IDayTiming } from '../types';

export const DEFAULT_OPEN_TIME = '09:00';
export const DEFAULT_CLOSE_TIME = '22:00';

export const DEFAULT_WEEKLY_TIMING: readonly IDayTiming[] = DAYS_OF_WEEK.map((day) => ({
    day,
    isOpen: true,
    openTime: DEFAULT_OPEN_TIME,
    closeTime: DEFAULT_CLOSE_TIME,
}));

const JS_DAY_INDEX_TO_DAY: readonly DayOfWeek[] = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
];

export const getLocalDateString = (date: Date = new Date()): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const getCurrentDayOfWeek = (date: Date = new Date()): DayOfWeek => {
    return JS_DAY_INDEX_TO_DAY[date.getDay()];
};

export const normalizeWeeklyTiming = (
    input?: ReadonlyArray<Partial<IDayTiming>> | null,
    fallback: ReadonlyArray<IDayTiming> = DEFAULT_WEEKLY_TIMING,
): IDayTiming[] => {
    const fallbackByDay = new Map<DayOfWeek, IDayTiming>(fallback.map((item) => [item.day, item]));
    const inputByDay = new Map<DayOfWeek, Partial<IDayTiming>>();

    if (Array.isArray(input)) {
        for (const item of input) {
            if (item?.day && DAYS_OF_WEEK.includes(item.day)) {
                inputByDay.set(item.day, item);
            }
        }
    }

    return DAYS_OF_WEEK.map((day) => {
        const base = fallbackByDay.get(day) ?? {
            day,
            isOpen: true,
            openTime: DEFAULT_OPEN_TIME,
            closeTime: DEFAULT_CLOSE_TIME,
        };
        const entry = inputByDay.get(day);
        return {
            day,
            isOpen: typeof entry?.isOpen === 'boolean' ? entry.isOpen : base.isOpen,
            openTime: entry?.openTime || base.openTime,
            closeTime: entry?.closeTime || base.closeTime,
        };
    });
};

export const resolveBranchTimingInfo = (
    branch: {
        usesDefaultTiming?: boolean;
        weeklyTiming?: IDayTiming[];
        holidays?: IBranchHoliday[];
    },
    defaultWeeklyTiming: ReadonlyArray<IDayTiming>,
    now: Date = new Date(),
): IBranchTimingInfo => {
    const normalizedDefault = normalizeWeeklyTiming(defaultWeeklyTiming);
    const usesDefaultTiming = branch.usesDefaultTiming !== false;
    const hasCustomTiming = Array.isArray(branch.weeklyTiming) && branch.weeklyTiming.length > 0;

    const weeklyTiming =
        usesDefaultTiming || !hasCustomTiming
            ? normalizedDefault
            : normalizeWeeklyTiming(branch.weeklyTiming, normalizedDefault);

    const holidays = Array.isArray(branch.holidays)
        ? [...branch.holidays].sort((a, b) => a.date.localeCompare(b.date))
        : [];

    const todayStr = getLocalDateString(now);
    const todayHoliday = holidays.find((holiday) => holiday.date === todayStr) ?? null;
    const todayDay = getCurrentDayOfWeek(now);
    const todayTiming = weeklyTiming.find((entry) => entry.day === todayDay) ?? null;
    const isOpenToday = Boolean(!todayHoliday && todayTiming?.isOpen);

    return {
        usesDefaultTiming,
        weeklyTiming,
        holidays,
        todayHoliday,
        todayTiming,
        isOpenToday,
    };
};

export const assertBranchOpenForOrdering = (
    branch: {
        isBlocked?: boolean;
        usesDefaultTiming?: boolean;
        weeklyTiming?: IDayTiming[];
        holidays?: IBranchHoliday[];
    },
    defaultWeeklyTiming: ReadonlyArray<IDayTiming>,
    now: Date = new Date(),
): void => {
    if (branch.isBlocked) {
        throw new BadRequestError('This restaurant branch is currently unavailable');
    }

    const branchTiming = resolveBranchTimingInfo(branch, defaultWeeklyTiming, now);
    if (branchTiming.todayHoliday) {
        throw new BadRequestError(`This branch is closed today (${branchTiming.todayHoliday.reason})`);
    }
    if (branchTiming.todayTiming && !branchTiming.todayTiming.isOpen) {
        throw new BadRequestError(`This branch is closed on ${branchTiming.todayTiming.day}`);
    }
};
