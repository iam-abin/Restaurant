import { z } from 'zod';
import { optionalTrimmedString } from './common.validation';
import { MAX_SEARCH_LENGTH } from './validation-limits';

export const searchCuisineQuerySchema = z
    .object({
        searchText: optionalTrimmedString('Search text', MAX_SEARCH_LENGTH),
    })
    .strict();
