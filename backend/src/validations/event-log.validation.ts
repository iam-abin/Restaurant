import { z } from 'zod';
import { COMPANY_USER_ROLES } from '../types';
import {
    emptyToUndefined,
    optionalMongoIdSchema,
    optionalTrimmedString,
    paginationQuerySchema,
} from './common.validation';
import {
    EVENT_LOG_ACTION_TYPE_MAX_LENGTH,
    EVENT_LOG_RESOURCE_MAX_LENGTH,
    MAX_SEARCH_LENGTH,
} from './validation-limits';

export const eventLogsQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        userId: optionalMongoIdSchema('userId'),
        userRole: emptyToUndefined(z.enum(COMPANY_USER_ROLES as [string, ...string[]]).optional()),
        actionType: optionalTrimmedString('actionType', EVENT_LOG_ACTION_TYPE_MAX_LENGTH),
        resource: optionalTrimmedString('resource', EVENT_LOG_RESOURCE_MAX_LENGTH),
        outcome: emptyToUndefined(z.enum(['success', 'failure']).optional()),
    })
    .strict();
