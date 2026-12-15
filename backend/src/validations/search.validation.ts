import { optionalTrimmedString, paginationQuerySchema } from './common.validation';

export const searchRequestQuerySchema = paginationQuerySchema
    .extend({
        searchText: optionalTrimmedString('SearchText', 100),
    })
    .strict();
