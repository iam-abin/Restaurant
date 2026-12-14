import { z } from 'zod';
import { optionalTrimmedString } from './common.validation';

export const searchCuisineQuerySchema = z
    .object({
        searchText: optionalTrimmedString('Search text', 100),
    })
    .strict();
