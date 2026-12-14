import { z } from 'zod';
import { emptyToUndefined, optionalCoercedNumberInRange } from './common.validation';

export const MINIMUM_YEAR_VALUE = 1000;
export const MAXIMUM_YEAR_VALUE = 9999;

export const dashboardGraphQuerySchema = z
    .object({
        year: emptyToUndefined(
            optionalCoercedNumberInRange('Year', MINIMUM_YEAR_VALUE, MAXIMUM_YEAR_VALUE, true),
        ),
    })
    .strict();
