import { BadRequestError } from '../errors';
import { IAdminReportQuery, IReportTimelinePoint, ReportPeriod } from '../types';

export interface ResolvedReportRange {
    period: ReportPeriod;
    start: Date;
    end: Date;
    rangeLabel: string;
    groupBy: 'hour' | 'day' | 'month';
    tzOffsetMinutes: number;
}

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const parseIsoDayParts = (isoDate: string): { year: number; month: number; day: number } => {
    if (!ISO_DATE_REGEX.test(isoDate)) {
        throw new BadRequestError('Dates must use YYYY-MM-DD format');
    }
    const [year, month, day] = isoDate.split('-').map(Number);
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
        throw new BadRequestError(`Invalid calendar date: ${isoDate}`);
    }
    return { year, month, day };
};

const toUtcBounds = (
    startLocalMs: number,
    endLocalMs: number,
    offsetMs: number,
): { start: Date; end: Date } => ({
    start: new Date(startLocalMs + offsetMs),
    end: new Date(endLocalMs + offsetMs),
});

const formatYmdFromUtc = (d: Date): string => d.toISOString().slice(0, 10);

export const resolveReportRange = (query: IAdminReportQuery, now: Date = new Date()): ResolvedReportRange => {
    const period: ReportPeriod = query.period ?? 'today';
    const tzOffsetMinutes =
        typeof query.tzOffsetMinutes === 'number' && Number.isFinite(query.tzOffsetMinutes)
            ? query.tzOffsetMinutes
            : 0;
    // JS getTimezoneOffset(): UTC - local in minutes (e.g. IST = -330)
    const offsetMs = tzOffsetMinutes * 60 * 1000;
    const shiftedNow = new Date(now.getTime() - offsetMs);
    const nowY = shiftedNow.getUTCFullYear();
    const nowM = shiftedNow.getUTCMonth();
    const nowD = shiftedNow.getUTCDate();

    if (period === 'today') {
        const startLocalMs = Date.UTC(nowY, nowM, nowD, 0, 0, 0, 0);
        const endLocalMs = Date.UTC(nowY, nowM, nowD, 23, 59, 59, 999);
        const { start, end } = toUtcBounds(startLocalMs, endLocalMs, offsetMs);
        return {
            period,
            start,
            end,
            rangeLabel: `Today (${formatYmdFromUtc(new Date(startLocalMs))})`,
            groupBy: 'hour',
            tzOffsetMinutes,
        };
    }

    if (period === 'week') {
        const dayOfWeek = shiftedNow.getUTCDay(); // 0=Sun..6=Sat
        const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
        const startLocalMs = Date.UTC(nowY, nowM, nowD - diffToMonday, 0, 0, 0, 0);
        const endLocalMs = Date.UTC(nowY, nowM, nowD - diffToMonday + 6, 23, 59, 59, 999);
        const { start, end } = toUtcBounds(startLocalMs, endLocalMs, offsetMs);
        return {
            period,
            start,
            end,
            rangeLabel: `This Week (${formatYmdFromUtc(new Date(startLocalMs))} to ${formatYmdFromUtc(
                new Date(endLocalMs),
            )})`,
            groupBy: 'day',
            tzOffsetMinutes,
        };
    }

    if (period === 'month') {
        const startLocalMs = Date.UTC(nowY, nowM, 1, 0, 0, 0, 0);
        const endLocalMs = Date.UTC(nowY, nowM + 1, 0, 23, 59, 59, 999);
        const { start, end } = toUtcBounds(startLocalMs, endLocalMs, offsetMs);
        return {
            period,
            start,
            end,
            rangeLabel: `This Month (${MONTH_LABELS[nowM]} ${nowY})`,
            groupBy: 'day',
            tzOffsetMinutes,
        };
    }

    if (period === 'year') {
        const targetYear = query.year ?? nowY;
        const startLocalMs = Date.UTC(targetYear, 0, 1, 0, 0, 0, 0);
        const endLocalMs = Date.UTC(targetYear, 11, 31, 23, 59, 59, 999);
        const { start, end } = toUtcBounds(startLocalMs, endLocalMs, offsetMs);
        return {
            period,
            start,
            end,
            rangeLabel: `Year ${targetYear}`,
            groupBy: 'month',
            tzOffsetMinutes,
        };
    }

    if (!query.startDate || !query.endDate) {
        throw new BadRequestError('Both startDate and endDate are required for custom reports');
    }
    const startParts = parseIsoDayParts(query.startDate);
    const endParts = parseIsoDayParts(query.endDate);
    const startLocalMs = Date.UTC(startParts.year, startParts.month - 1, startParts.day, 0, 0, 0, 0);
    const endLocalMs = Date.UTC(endParts.year, endParts.month - 1, endParts.day, 23, 59, 59, 999);

    if (startLocalMs > endLocalMs) {
        throw new BadRequestError('startDate must be before or equal to endDate');
    }

    const spanDays = Math.ceil((endLocalMs - startLocalMs) / (24 * 60 * 60 * 1000));
    if (spanDays > 1096) {
        throw new BadRequestError('Custom report range cannot exceed 3 years');
    }

    const { start, end } = toUtcBounds(startLocalMs, endLocalMs, offsetMs);
    return {
        period: 'custom',
        start,
        end,
        rangeLabel: `${query.startDate} to ${query.endDate}`,
        groupBy: spanDays === 1 ? 'hour' : spanDays > 92 ? 'month' : 'day',
        tzOffsetMinutes,
    };
};

export interface RawBucketCount {
    bucket: string;
    orders?: number;
    revenue?: number;
    count?: number;
}

export const buildReportTimeline = (params: {
    range: ResolvedReportRange;
    orderBuckets: RawBucketCount[];
    customerBuckets: RawBucketCount[];
    branchBuckets: RawBucketCount[];
}): IReportTimelinePoint[] => {
    const { range, orderBuckets, customerBuckets, branchBuckets } = params;
    const orderMap = new Map(orderBuckets.map((b) => [b.bucket, b]));
    const custMap = new Map(customerBuckets.map((b) => [b.bucket, b.count ?? 0]));
    const branchMap = new Map(branchBuckets.map((b) => [b.bucket, b.count ?? 0]));

    const points: IReportTimelinePoint[] = [];
    const offsetMs = range.tzOffsetMinutes * 60 * 1000;
    const localStart = new Date(range.start.getTime() - offsetMs);
    const localEnd = new Date(range.end.getTime() - offsetMs);

    if (range.groupBy === 'hour') {
        for (let h = 0; h < 24; h++) {
            const key = String(h).padStart(2, '0');
            const label = `${key}:00`;
            const ord = orderMap.get(key);
            points.push({
                key,
                label,
                orders: ord?.orders ?? 0,
                revenue: Number((ord?.revenue ?? 0).toFixed(2)),
                newCustomers: custMap.get(key) ?? 0,
                newBranches: branchMap.get(key) ?? 0,
            });
        }
        return points;
    }

    if (range.groupBy === 'month') {
        let cursorY = localStart.getUTCFullYear();
        let cursorM = localStart.getUTCMonth();
        const endY = localEnd.getUTCFullYear();
        const endM = localEnd.getUTCMonth();
        while (cursorY < endY || (cursorY === endY && cursorM <= endM)) {
            const key = `${cursorY}-${String(cursorM + 1).padStart(2, '0')}`;
            const label = `${MONTH_LABELS[cursorM]} ${cursorY}`;
            const ord = orderMap.get(key);
            points.push({
                key,
                label,
                orders: ord?.orders ?? 0,
                revenue: Number((ord?.revenue ?? 0).toFixed(2)),
                newCustomers: custMap.get(key) ?? 0,
                newBranches: branchMap.get(key) ?? 0,
            });
            cursorM += 1;
            if (cursorM > 11) {
                cursorM = 0;
                cursorY += 1;
            }
        }
        return points;
    }

    const cursor = new Date(
        Date.UTC(localStart.getUTCFullYear(), localStart.getUTCMonth(), localStart.getUTCDate()),
    );
    const endDayMs = Date.UTC(localEnd.getUTCFullYear(), localEnd.getUTCMonth(), localEnd.getUTCDate());
    while (cursor.getTime() <= endDayMs) {
        const key = cursor.toISOString().slice(0, 10);
        const ord = orderMap.get(key);
        points.push({
            key,
            label: key,
            orders: ord?.orders ?? 0,
            revenue: Number((ord?.revenue ?? 0).toFixed(2)),
            newCustomers: custMap.get(key) ?? 0,
            newBranches: branchMap.get(key) ?? 0,
        });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
    }

    return points;
};
