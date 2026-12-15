import { z } from 'zod';
import {
    coercedNumberInRange,
    MAX_PRICE,
    optionalCoercedNumberInRange,
    optionalImageFileSchema,
    optionalMongoIdFieldSchema,
    optionalTrimmedString,
    trimmedString,
} from './common';

export const menuSchema = z
    .object({
        name: trimmedString('Name', 2, 50),
        description: optionalTrimmedString('Description', 200, 10),
        cuisine: trimmedString('Cuisine', 2, 50),
        price: coercedNumberInRange('Price', 0, MAX_PRICE),
        salePrice: optionalCoercedNumberInRange('SalePrice', 0, MAX_PRICE),
        featured: z.boolean(),
        image: optionalImageFileSchema,
    })
    .refine((data) => data.salePrice === undefined || data.salePrice <= data.price, {
        message: 'SalePrice must be less than or equal to the original price',
        path: ['salePrice'],
    });

export const getGlobalProductSchema = (isEditMode: boolean) =>
    z
        .object({
            name: trimmedString('Name', 2, 50),
            description: trimmedString('Description', 10, 200),
            cuisine: optionalTrimmedString('Cuisine', 50, 2),
            categoryId: optionalMongoIdFieldSchema('categoryId'),
            subCategoryId: optionalMongoIdFieldSchema('subCategoryId'),
            price: coercedNumberInRange('Price', 0, MAX_PRICE),
            salePrice: coercedNumberInRange('SalePrice', 0, MAX_PRICE),
            featured: z.boolean(),
            image: isEditMode
                ? optionalImageFileSchema
                : z
                      .instanceof(File, { message: 'Product image is required' })
                      .refine((file) => file.size > 0, { message: 'Image file cannot be empty' }),
        })
        .refine((data) => data.salePrice <= data.price, {
            message: 'SalePrice must be less than or equal to the original price',
            path: ['salePrice'],
        })
        .refine((data) => Boolean(data.categoryId || data.cuisine), {
            message: 'Please choose a Category or enter a Cuisine tag',
            path: ['cuisine'],
        });

export const categoryFormSchema = z.object({
    name: trimmedString('Category name', 2, 50),
    description: optionalTrimmedString('Description', 200),
    parentId: optionalMongoIdFieldSchema('parentId'),
});

export type MenuFormSchema = z.infer<typeof menuSchema>;
export type CategoryFormSchema = z.infer<typeof categoryFormSchema>;
