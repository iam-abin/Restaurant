export const MONTH_LABELS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
] as const;

export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const REPORT_PERIODS = ['today', 'week', 'month', 'year', 'custom'] as const;
export const MAX_REPORT_ORDER_ROWS = 2000;
