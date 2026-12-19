import { z } from 'zod';
import { emptyToUndefined, optionalCoercedNumberInRange } from './common.validation';

export const MINIMUM_YEAR_VALUE = 1000;
export const MAXIMUM_YEAR_VALUE = 9999;

const REPORT_PERIODS = ['today', 'week', 'month', 'year', 'custom'] as const;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const dashboardGraphQuerySchema = z
    .object({
        year: emptyToUndefined(
            optionalCoercedNumberInRange('Year', MINIMUM_YEAR_VALUE, MAXIMUM_YEAR_VALUE, true),
        ),
    })
    .strict();

export const adminReportQuerySchema = z
    .object({
        period: emptyToUndefined(z.enum(REPORT_PERIODS).optional()).default('today'),
        year: emptyToUndefined(
            optionalCoercedNumberInRange('Year', MINIMUM_YEAR_VALUE, MAXIMUM_YEAR_VALUE, true),
        ),
        startDate: emptyToUndefined(
            z.string().trim().regex(ISO_DATE_REGEX, 'Start date must be YYYY-MM-DD').optional(),
        ),
        endDate: emptyToUndefined(
            z.string().trim().regex(ISO_DATE_REGEX, 'End date must be YYYY-MM-DD').optional(),
        ),
        tzOffsetMinutes: emptyToUndefined(optionalCoercedNumberInRange('Timezone offset', -840, 840, true)),
    })
    .strict()
    .superRefine((data, ctx) => {
        if (data.period === 'custom') {
            if (!data.startDate) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['startDate'],
                    message: 'Start date is required for custom reports',
                });
            }
            if (!data.endDate) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['endDate'],
                    message: 'End date is required for custom reports',
                });
            }
            if (data.startDate && data.endDate && data.startDate > data.endDate) {
                ctx.addIssue({
                    code: 'custom',
                    path: ['endDate'],
                    message: 'End date must be on or after start date',
                });
            }
        }
    });
