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

const MAX_PRICE = 100000;

export const addMenuSchema = z
    .object({
        name: trimmedString('Name', 2, 50),
        description: optionalTrimmedString('Description', 200, 10),
        cuisine: trimmedString('Cuisine', 2, 50),
        price: coercedNumberInRange('Price', 0, MAX_PRICE),
        salePrice: coercedNumberInRange('SalePrice', 0, MAX_PRICE),
        featured: booleanFromInput('Featured'),
        image: optionalTrimmedString('Image', 2048),
        imageUrl: optionalTrimmedString('Image URL', 2048),
    })
    .strict()
    .refine((data) => data.salePrice <= data.price, {
        message: 'SalePrice must be less than or equal to the original price',
        path: ['salePrice'],
    });

export const updateMenuSchema = z
    .object({
        name: optionalTrimmedString('Name', 50, 2),
        description: optionalTrimmedString('Description', 200, 10),
        cuisine: optionalTrimmedString('Cuisine', 50, 2),
        price: optionalCoercedNumberInRange('Price', 0, MAX_PRICE),
        salePrice: optionalCoercedNumberInRange('SalePrice', 0, MAX_PRICE),
        featured: optionalBooleanFromInput('Featured'),
        image: optionalTrimmedString('Image', 2048),
        imageUrl: optionalTrimmedString('Image URL', 2048),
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
        search: optionalTrimmedString('Search', 100),
        status: emptyToUndefined(z.enum(['active', 'disabled']).optional()),
        cuisine: optionalTrimmedString('Cuisine', 60),
        categoryId: optionalMongoIdSchema('categoryId'),
        subCategoryId: optionalMongoIdSchema('subCategoryId'),
        featuredOnly: emptyToUndefined(z.enum(['true', 'false']).optional()),
    })
    .strict();

export const adminProductBranchesQuerySchema = paginationQuerySchema
    .extend({
        search: optionalTrimmedString('Search', 100),
        status: emptyToUndefined(z.enum(['active', 'inactive']).optional()),
    })
    .strict();

export const addGlobalProductSchema = z
    .object({
        name: trimmedString('Name', 2, 50),
        description: trimmedString('Description', 10, 200),
        cuisine: optionalTrimmedString('Cuisine', 50, 2),
        categoryId: optionalMongoIdSchema('categoryId'),
        subCategoryId: optionalMongoIdSchema('subCategoryId'),
        price: coercedNumberInRange('Price', 0, MAX_PRICE),
        salePrice: coercedNumberInRange('SalePrice', 0, MAX_PRICE),
        featured: optionalBooleanFromInput('Featured'),
        image: optionalTrimmedString('Image', 2048),
        imageUrl: optionalTrimmedString('Image URL', 2048),
    })
    .strict()
    .refine((data) => data.salePrice <= data.price, {
        message: 'SalePrice must be less than or equal to the original price',
        path: ['salePrice'],
    });

export const updateGlobalProductSchema = z
    .object({
        name: optionalTrimmedString('Name', 50, 2),
        description: optionalTrimmedString('Description', 200, 10),
        cuisine: optionalTrimmedString('Cuisine', 50, 2),
        categoryId: optionalMongoIdSchema('categoryId'),
        subCategoryId: optionalMongoIdSchema('subCategoryId'),
        price: optionalCoercedNumberInRange('Price', 0, MAX_PRICE),
        salePrice: optionalCoercedNumberInRange('SalePrice', 0, MAX_PRICE),
        featured: optionalBooleanFromInput('Featured'),
        image: optionalTrimmedString('Image', 2048),
        imageUrl: optionalTrimmedString('Image URL', 2048),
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
        search: optionalTrimmedString('Search', 100),
        type: emptyToUndefined(z.enum(['category', 'subcategory']).optional()),
        parentId: optionalMongoIdSchema('parentId'),
        status: emptyToUndefined(z.enum(['active', 'inactive']).optional()),
    })
    .strict();

export const createCategorySchema = z
    .object({
        name: trimmedString('Category name', 2, 50),
        description: optionalTrimmedString('Description', 200),
        parentId: optionalMongoIdSchema('parentId'),
    })
    .strict();

export const updateCategorySchema = z
    .object({
        name: optionalTrimmedString('Category name', 50, 2),
        description: optionalTrimmedString('Description', 200),
        parentId: optionalMongoIdSchema('parentId'),
        isActive: optionalBooleanFromInput('isActive'),
    })
    .strict();
