import { z } from 'zod';
import {
    booleanFromInput,
    coercedNumberInRange,
    emptyToUndefined,
    optionalBooleanFromInput,
    optionalCoercedNumberInRange,
    optionalMongoIdSchema,
    optionalTrimmedString,
    paginationQuerySchema,
    trimmedString,
} from './common.validation';
import {
    MAX_CUISINE_FILTER_LENGTH,
    MAX_CUISINE_LENGTH,
    MAX_MENU_DESCRIPTION_LENGTH,
    MAX_MENU_NAME_LENGTH,
    MAX_MENU_PRICE,
    MAX_SEARCH_LENGTH,
    MAX_URL_LENGTH,
    MIN_CUISINE_LENGTH,
    MIN_MENU_DESCRIPTION_LENGTH,
    MIN_MENU_NAME_LENGTH,
    MIN_MENU_PRICE,
} from './validation-limits';

export const addMenuSchema = z
    .object({
        name: trimmedString('Name', MIN_MENU_NAME_LENGTH, MAX_MENU_NAME_LENGTH),
        description: optionalTrimmedString(
            'Description',
            MAX_MENU_DESCRIPTION_LENGTH,
            MIN_MENU_DESCRIPTION_LENGTH,
        ),
        cuisine: trimmedString('Cuisine', MIN_CUISINE_LENGTH, MAX_CUISINE_LENGTH),
        price: coercedNumberInRange('Price', MIN_MENU_PRICE, MAX_MENU_PRICE),
        salePrice: coercedNumberInRange('SalePrice', MIN_MENU_PRICE, MAX_MENU_PRICE),
        featured: booleanFromInput('Featured'),
        image: optionalTrimmedString('Image', MAX_URL_LENGTH),
        imageUrl: optionalTrimmedString('Image URL', MAX_URL_LENGTH),
    })
    .strict()
    .refine((data) => data.salePrice <= data.price, {
        message: 'SalePrice must be less than or equal to the original price',
        path: ['salePrice'],
    });

export const updateMenuSchema = z
    .object({
        name: optionalTrimmedString('Name', MAX_MENU_NAME_LENGTH, MIN_MENU_NAME_LENGTH),
        description: optionalTrimmedString(
            'Description',
            MAX_MENU_DESCRIPTION_LENGTH,
            MIN_MENU_DESCRIPTION_LENGTH,
        ),
        cuisine: optionalTrimmedString('Cuisine', MAX_CUISINE_LENGTH, MIN_CUISINE_LENGTH),
        price: optionalCoercedNumberInRange('Price', MIN_MENU_PRICE, MAX_MENU_PRICE),
        salePrice: optionalCoercedNumberInRange('SalePrice', MIN_MENU_PRICE, MAX_MENU_PRICE),
        featured: optionalBooleanFromInput('Featured'),
        image: optionalTrimmedString('Image', MAX_URL_LENGTH),
        imageUrl: optionalTrimmedString('Image URL', MAX_URL_LENGTH),
        clearImage: optionalBooleanFromInput('clearImage'),
    })
    .strict()
    .refine(
        (data) => data.price === undefined || data.salePrice === undefined || data.salePrice <= data.price,
        {
            message: 'SalePrice must be less than or equal to the original price',
            path: ['salePrice'],
        },
    );

export const adminProductsQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        status: emptyToUndefined(z.enum(['active', 'disabled']).optional()),
        cuisine: optionalTrimmedString('Cuisine', MAX_CUISINE_FILTER_LENGTH),
        categoryId: optionalMongoIdSchema('categoryId'),
        subCategoryId: optionalMongoIdSchema('subCategoryId'),
        featuredOnly: emptyToUndefined(z.enum(['true', 'false']).optional()),
    })
    .strict();

export const adminProductBranchesQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        status: emptyToUndefined(z.enum(['active', 'inactive']).optional()),
    })
    .strict();

export const addGlobalProductSchema = z
    .object({
        name: trimmedString('Name', MIN_MENU_NAME_LENGTH, MAX_MENU_NAME_LENGTH),
        description: trimmedString('Description', MIN_MENU_DESCRIPTION_LENGTH, MAX_MENU_DESCRIPTION_LENGTH),
        cuisine: optionalTrimmedString('Cuisine', MAX_CUISINE_LENGTH, MIN_CUISINE_LENGTH),
        categoryId: optionalMongoIdSchema('categoryId'),
        subCategoryId: optionalMongoIdSchema('subCategoryId'),
        price: coercedNumberInRange('Price', MIN_MENU_PRICE, MAX_MENU_PRICE),
        salePrice: coercedNumberInRange('SalePrice', MIN_MENU_PRICE, MAX_MENU_PRICE),
        featured: optionalBooleanFromInput('Featured'),
        image: optionalTrimmedString('Image', MAX_URL_LENGTH),
        imageUrl: optionalTrimmedString('Image URL', MAX_URL_LENGTH),
    })
    .strict()
    .refine((data) => data.salePrice <= data.price, {
        message: 'SalePrice must be less than or equal to the original price',
        path: ['salePrice'],
    });

export const updateGlobalProductSchema = z
    .object({
        name: optionalTrimmedString('Name', MAX_MENU_NAME_LENGTH, MIN_MENU_NAME_LENGTH),
        description: optionalTrimmedString(
            'Description',
            MAX_MENU_DESCRIPTION_LENGTH,
            MIN_MENU_DESCRIPTION_LENGTH,
        ),
        cuisine: optionalTrimmedString('Cuisine', MAX_CUISINE_LENGTH, MIN_CUISINE_LENGTH),
        categoryId: optionalMongoIdSchema('categoryId'),
        subCategoryId: optionalMongoIdSchema('subCategoryId'),
        price: optionalCoercedNumberInRange('Price', MIN_MENU_PRICE, MAX_MENU_PRICE),
        salePrice: optionalCoercedNumberInRange('SalePrice', MIN_MENU_PRICE, MAX_MENU_PRICE),
        featured: optionalBooleanFromInput('Featured'),
        image: optionalTrimmedString('Image', MAX_URL_LENGTH),
        imageUrl: optionalTrimmedString('Image URL', MAX_URL_LENGTH),
        clearImage: optionalBooleanFromInput('clearImage'),
    })
    .strict()
    .refine(
        (data) => data.price === undefined || data.salePrice === undefined || data.salePrice <= data.price,
        {
            message: 'SalePrice must be less than or equal to the original price',
            path: ['salePrice'],
        },
    );

export const categoriesQuerySchema = paginationQuerySchema
    .extend({
        tree: emptyToUndefined(z.enum(['true', 'false']).optional()),
        search: optionalTrimmedString('Search', MAX_SEARCH_LENGTH),
        type: emptyToUndefined(z.enum(['category', 'subcategory']).optional()),
        parentId: optionalMongoIdSchema('parentId'),
        status: emptyToUndefined(z.enum(['active', 'inactive']).optional()),
    })
    .strict();

export const createCategorySchema = z
    .object({
        name: trimmedString('Category name', MIN_MENU_NAME_LENGTH, MAX_MENU_NAME_LENGTH),
        description: optionalTrimmedString('Description', MAX_MENU_DESCRIPTION_LENGTH),
        parentId: optionalMongoIdSchema('parentId'),
    })
    .strict();

export const updateCategorySchema = z
    .object({
        name: optionalTrimmedString('Category name', MAX_MENU_NAME_LENGTH, MIN_MENU_NAME_LENGTH),
        description: optionalTrimmedString('Description', MAX_MENU_DESCRIPTION_LENGTH),
        parentId: optionalMongoIdSchema('parentId'),
        isActive: optionalBooleanFromInput('isActive'),
    })
    .strict();
