import { optionalTrimmedString, paginationQuerySchema } from './common.validation';
import { MAX_SEARCH_LENGTH } from './validation-limits';

export const searchRequestQuerySchema = paginationQuerySchema
    .extend({
        searchText: optionalTrimmedString('SearchText', MAX_SEARCH_LENGTH),
    })
    .strict();
