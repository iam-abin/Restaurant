import { body, query, ValidationChain } from 'express-validator';
import { BadRequestError } from '../../errors';
import { validateAllowedFields } from './allowed-fields.validation';
import { paginationValidator } from './pagination.validation';

const nameMinimumLength: number = 2;
const nameMaximumLength: number = 50;

const cuisineNameMinimumLength: number = 2;
const cuisineNameMaximumLength: number = 50;

const descriptionMinimumLength: number = 10;
const descriptionMaximumLength: number = 200;

const minimumPrice: number = 0;
const maxPriceLimit: number = 100000; // Maximum price limit

const menuAllowedFields: string[] = ['name', 'description', 'cuisine', 'price', 'salePrice', 'featured'];

export const addMenuRequestBodyValidator: ValidationChain[] = [
    body('name')
        .notEmpty()
        .withMessage('Name is required')
        .isString()
        .withMessage('Name must be a string')
        .trim()
        .isLength({ min: nameMinimumLength, max: nameMaximumLength })
        .withMessage(`Name must be between ${nameMinimumLength} and ${nameMaximumLength} characters long`)
        .escape(),
    body('description')
        .optional()
        .isString()
        .withMessage('Description must be a string')
        .trim()
        .isLength({ min: descriptionMinimumLength, max: descriptionMaximumLength })
        .withMessage(
            `Description must be between ${descriptionMinimumLength} and ${descriptionMaximumLength} characters long`,
        ),
    body('cuisine')
        .notEmpty()
        .withMessage('Cuisine is required')
        .isString()
        .withMessage('Cuisine must be a string')
        .trim()
        .isLength({ min: cuisineNameMinimumLength, max: cuisineNameMaximumLength })
        .withMessage(
            `Cuisine name must be between ${cuisineNameMinimumLength} and ${cuisineNameMaximumLength} characters long`,
        )
        .escape(),
    body('price')
        .notEmpty()
        .withMessage('Price is required')
        .isFloat({ min: minimumPrice, max: maxPriceLimit })
        .withMessage(`Price must be a positive number and less than ${maxPriceLimit}`)
        .toFloat(),
    body('salePrice')
        .notEmpty()
        .withMessage('SalePrice is required')
        .isFloat({ min: minimumPrice, max: maxPriceLimit })
        .withMessage(`SalePrice must be a positive number and less than ${maxPriceLimit}`)
        .toFloat()
        .custom((value: number, { req }) => {
            const price = req.body.price as number;
            const salePrice: number = value;

            if (!isNaN(price) && salePrice > price) {
                throw new BadRequestError('SalePrice must be less than or equal to the original price');
            }
            return true;
        }),
    body('featured')
        .notEmpty()
        .withMessage('Featured is required')
        .isBoolean()
        .withMessage('Featured must be a boolean'),
    body('*').custom(validateAllowedFields(menuAllowedFields)),
];

export const updateMenuRequestBodyValidator: ValidationChain[] = [
    body('name')
        .optional()
        .isString()
        .withMessage('Name must be a string')
        .trim()
        .isLength({ min: nameMinimumLength, max: nameMaximumLength })
        .withMessage(`Name must be between ${nameMinimumLength} and ${nameMaximumLength} characters long`)
        .escape(),
    body('description')
        .optional()
        .isString()
        .withMessage('Description must be a string')
        .trim()
        .isLength({ min: descriptionMinimumLength, max: descriptionMaximumLength })
        .withMessage(
            `Description must be between ${descriptionMinimumLength} and ${descriptionMaximumLength} characters long`,
        ),
    body('cuisine')
        .optional()
        .isString()
        .withMessage('Cuisine must be a string')
        .trim()
        .isLength({ min: cuisineNameMinimumLength, max: cuisineNameMaximumLength })
        .withMessage(
            `Cuisine name must be between ${cuisineNameMinimumLength} and ${cuisineNameMaximumLength} characters long`,
        )
        .escape(),
    body('price')
        .optional()
        .isFloat({ min: minimumPrice, max: maxPriceLimit })
        .withMessage(`Price must be a positive number and less than ${maxPriceLimit}`)
        .toFloat(),
    body('salePrice')
        .notEmpty()
        .withMessage('SalePrice is required')
        .isFloat({ min: minimumPrice, max: maxPriceLimit })
        .withMessage(`SalePrice must be a positive number and less than ${maxPriceLimit}`)
        .toFloat()
        .custom((value, { req }) => {
            const price: number = req.body.price;
            const salePrice: number = value;

            if (!isNaN(price) && salePrice > price) {
                throw new BadRequestError('SalePrice must be less than or equal to the original price');
            }
            return true;
        }),
    body('featured').optional().isBoolean().withMessage('Featured must be a boolean'),
    body('*').custom(validateAllowedFields(menuAllowedFields)),
];

export const adminProductsQueryValidator: ValidationChain[] = [
    ...paginationValidator,
    query('search').optional().isString().trim().isLength({ max: 100 }),
    query('status')
        .optional({ values: 'falsy' })
        .isIn(['active', 'disabled'])
        .withMessage('status must be active or disabled'),
    query('cuisine').optional().isString().trim().isLength({ max: 60 }),
    query('categoryId')
        .optional({ values: 'falsy' })
        .isMongoId()
        .withMessage('categoryId must be a valid ID'),
    query('subCategoryId')
        .optional({ values: 'falsy' })
        .isMongoId()
        .withMessage('subCategoryId must be a valid ID'),
    query('featuredOnly').optional().isIn(['true', 'false']),
];

export const adminProductBranchesQueryValidator: ValidationChain[] = [
    ...paginationValidator,
    query('search').optional().isString().trim().isLength({ max: 100 }),
    query('status')
        .optional({ values: 'falsy' })
        .isIn(['active', 'inactive'])
        .withMessage('status must be active or inactive'),
];

export const addGlobalProductValidator: ValidationChain[] = [
    body('name')
        .notEmpty()
        .withMessage('Name is required')
        .isString()
        .trim()
        .isLength({ min: nameMinimumLength, max: nameMaximumLength })
        .withMessage(`Name must be between ${nameMinimumLength} and ${nameMaximumLength} characters long`),
    body('description')
        .notEmpty()
        .withMessage('Description is required')
        .isString()
        .trim()
        .isLength({ min: descriptionMinimumLength, max: descriptionMaximumLength })
        .withMessage(
            `Description must be between ${descriptionMinimumLength} and ${descriptionMaximumLength} characters long`,
        ),
    body('cuisine')
        .optional({ values: 'falsy' })
        .isString()
        .trim()
        .isLength({ min: cuisineNameMinimumLength, max: cuisineNameMaximumLength })
        .withMessage(
            `Cuisine name must be between ${cuisineNameMinimumLength} and ${cuisineNameMaximumLength} characters long`,
        ),
    body('categoryId').optional({ values: 'falsy' }).isMongoId().withMessage('categoryId must be a valid ID'),
    body('subCategoryId')
        .optional({ values: 'falsy' })
        .isMongoId()
        .withMessage('subCategoryId must be a valid ID'),
    body('price')
        .notEmpty()
        .withMessage('Price is required')
        .isFloat({ min: minimumPrice, max: maxPriceLimit })
        .withMessage(`Price must be a positive number and less than ${maxPriceLimit}`)
        .toFloat(),
    body('salePrice')
        .notEmpty()
        .withMessage('SalePrice is required')
        .isFloat({ min: minimumPrice, max: maxPriceLimit })
        .withMessage(`SalePrice must be a positive number and less than ${maxPriceLimit}`)
        .toFloat()
        .custom((value: number, { req }) => {
            const price = req.body.price as number;
            if (!isNaN(price) && value > price) {
                throw new BadRequestError('SalePrice must be less than or equal to the original price');
            }
            return true;
        }),
    body('featured').optional().isBoolean().withMessage('Featured must be a boolean'),
];

export const updateGlobalProductValidator: ValidationChain[] = [
    body('name')
        .optional()
        .isString()
        .trim()
        .isLength({ min: nameMinimumLength, max: nameMaximumLength })
        .withMessage(`Name must be between ${nameMinimumLength} and ${nameMaximumLength} characters long`),
    body('description')
        .optional()
        .isString()
        .trim()
        .isLength({ min: descriptionMinimumLength, max: descriptionMaximumLength })
        .withMessage(
            `Description must be between ${descriptionMinimumLength} and ${descriptionMaximumLength} characters long`,
        ),
    body('cuisine')
        .optional({ values: 'falsy' })
        .isString()
        .trim()
        .isLength({ min: cuisineNameMinimumLength, max: cuisineNameMaximumLength })
        .withMessage(
            `Cuisine name must be between ${cuisineNameMinimumLength} and ${cuisineNameMaximumLength} characters long`,
        ),
    body('categoryId').optional({ values: 'falsy' }).isMongoId().withMessage('categoryId must be a valid ID'),
    body('subCategoryId')
        .optional({ values: 'falsy' })
        .isMongoId()
        .withMessage('subCategoryId must be a valid ID'),
    body('price')
        .optional()
        .isFloat({ min: minimumPrice, max: maxPriceLimit })
        .withMessage(`Price must be a positive number and less than ${maxPriceLimit}`)
        .toFloat(),
    body('salePrice')
        .optional()
        .isFloat({ min: minimumPrice, max: maxPriceLimit })
        .withMessage(`SalePrice must be a positive number and less than ${maxPriceLimit}`)
        .toFloat()
        .custom((value, { req }) => {
            const price: number = req.body.price;
            const salePrice: number = value;
            if (price !== undefined && !isNaN(price) && salePrice > price) {
                throw new BadRequestError('SalePrice must be less than or equal to the original price');
            }
            return true;
        }),
    body('featured').optional().isBoolean().withMessage('Featured must be a boolean'),
];

export const categoriesQueryValidator: ValidationChain[] = [
    ...paginationValidator,
    query('tree').optional().isIn(['true', 'false']),
    query('search').optional().isString().trim().isLength({ max: 100 }),
    query('type').optional({ values: 'falsy' }).isIn(['category', 'subcategory']),
    query('parentId').optional({ values: 'falsy' }).isMongoId(),
    query('status').optional({ values: 'falsy' }).isIn(['active', 'inactive']),
];

export const createCategoryValidator: ValidationChain[] = [
    body('name')
        .notEmpty()
        .withMessage('Category name is required')
        .isString()
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Category name must be between 2 and 50 characters'),
    body('description').optional().isString().trim().isLength({ max: 200 }),
    body('parentId').optional({ values: 'falsy' }).isMongoId().withMessage('parentId must be a valid ID'),
];

export const updateCategoryValidator: ValidationChain[] = [
    body('name')
        .optional()
        .isString()
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Category name must be between 2 and 50 characters'),
    body('description').optional().isString().trim().isLength({ max: 200 }),
    body('parentId').optional({ values: 'falsy' }).isMongoId().withMessage('parentId must be a valid ID'),
    body('isActive').optional().isBoolean().toBoolean(),
];
