import { z } from 'zod';
import { COMPANY_USER_ROLES } from '../types';
import {
    emptyToUndefined,
    optionalMongoIdSchema,
    optionalTrimmedString,
    paginationQuerySchema,
} from './common.validation';

export const eventLogsQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', 100),
        userId: optionalMongoIdSchema('userId'),
        userRole: emptyToUndefined(z.enum(COMPANY_USER_ROLES as [string, ...string[]]).optional()),
        actionType: optionalTrimmedString('actionType', 80),
        resource: optionalTrimmedString('resource', 60),
        outcome: emptyToUndefined(z.enum(['success', 'failure']).optional()),
    })
    .strict();
