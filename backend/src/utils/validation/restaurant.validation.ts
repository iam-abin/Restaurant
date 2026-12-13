import { query, body, ValidationChain } from 'express-validator';
import { paginationValidator } from './pagination.validation';
import { validateAllowedFields } from './allowed-fields.validation';

const NAME_MINIMUM_LENGTH: number = 1;
const NAME_MAXIMUM_LENGTH: number = 50;

const COUNTRY_MINIMUM_LENGTH: number = 2;
const COUNTRY_MAXIMUM_LENGTH: number = 60;

const CITY_MINIMUM_LENGTH: number = 2;
const CITY_MAXIMUM_LENGTH: number = 60;

const MINIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES: number = 1;
const MAXIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES: number = 300;

const SEARCH_KEY_LENGTH: number = 100;

const PHONE_NUMBER_LENGTH: number = 10;

const restaurantUpdateAllowedFields: string[] = ['name', 'city', 'country', 'deliveryTime', 'image', 'phone'];

export const restaurantUpdateValidator: ValidationChain[] = [
    body('image').optional().isString().withMessage('Image must be a string').trim(),
    body('name')
        .notEmpty()
        .withMessage('Name is required')
        .isString()
        .withMessage('Name must be a string')
        .isLength({ min: NAME_MINIMUM_LENGTH, max: NAME_MAXIMUM_LENGTH })
        .withMessage(`Name must be between ${NAME_MINIMUM_LENGTH} and ${NAME_MAXIMUM_LENGTH} characters long`)
        .trim()
        .escape(),
    body('city')
        .notEmpty()
        .withMessage('City is required')
        .isString()
        .withMessage('City must be a string')
        .isLength({ min: CITY_MINIMUM_LENGTH, max: CITY_MAXIMUM_LENGTH })
        .withMessage(
            `City name must be between ${CITY_MINIMUM_LENGTH} and ${CITY_MAXIMUM_LENGTH} characters long`,
        )
        .trim()
        .escape(),
    body('country')
        .notEmpty()
        .withMessage('Country is required')
        .isString()
        .withMessage('Country must be a string')
        .isLength({ min: COUNTRY_MINIMUM_LENGTH, max: COUNTRY_MAXIMUM_LENGTH })
        .withMessage(
            `Country must be between ${COUNTRY_MINIMUM_LENGTH} and ${COUNTRY_MAXIMUM_LENGTH} characters long`,
        )
        .trim()
        .escape(),
    body('deliveryTime')
        .notEmpty()
        .withMessage('Delivery time is required')
        .isInt({
            min: MINIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES,
            max: MAXIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES,
        })
        .withMessage(
            `Delivery time must be between ${MINIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES} and ${MAXIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES} minutes`,
        ),
    body('phone')
        .notEmpty()
        .withMessage('Phone number is required')
        .isNumeric()
        .withMessage('Phone number must be numeric')
        .isLength({ min: PHONE_NUMBER_LENGTH, max: PHONE_NUMBER_LENGTH })
        .withMessage(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits`)
        .trim()
        .toInt(),
    body('*').custom(validateAllowedFields(restaurantUpdateAllowedFields)),
];

export const searchFilterRestaurantValidator: ValidationChain[] = [
    // Validate the `searchText` in the URL parameter
    query('searchText')
        .notEmpty()
        .withMessage('Search text is required')
        .isString()
        .withMessage('Search text must be a string')
        .trim()
        .isLength({ max: SEARCH_KEY_LENGTH })
        .withMessage(`SearchText must not exceed ${SEARCH_KEY_LENGTH} characters`)
        .escape(),

    // Validate the `cuisinesList` in the query (optional, should be an array if provided)
    query('cuisinesList')
        .optional()
        .isArray()
        .withMessage('Cuisines list must be an array')
        .bail()
        .custom((value) => {
            if (!value.every((item: string) => typeof item === 'string')) {
                throw new Error('Each cuisine must be a string');
            }
            return true;
        }),

    // Validate the `searchQuery` in the query (optional, should be a string)
    query('searchQuery')
        .optional()
        .isString()
        .withMessage('Search query must be a string')
        .trim()
        .isLength({ max: SEARCH_KEY_LENGTH })
        .withMessage(`SearchQuery must not exceed ${SEARCH_KEY_LENGTH} characters`)
        .escape(),
    ...paginationValidator,
];

export const getBranchesQueryValidator: ValidationChain[] = [
    ...paginationValidator,
    query('search').optional().isString().trim().isLength({ max: SEARCH_KEY_LENGTH }),
    query('status').optional().isIn(['active', 'blocked']).withMessage('status must be active or blocked'),
];

export const createBranchValidator: ValidationChain[] = [
    body('name')
        .notEmpty()
        .withMessage('Branch name is required')
        .isString()
        .isLength({ min: NAME_MINIMUM_LENGTH, max: NAME_MAXIMUM_LENGTH })
        .withMessage(
            `Branch name must be between ${NAME_MINIMUM_LENGTH} and ${NAME_MAXIMUM_LENGTH} characters`,
        )
        .trim(),
    body('address')
        .notEmpty()
        .withMessage('Branch street address is required')
        .isString()
        .isLength({ min: 2, max: 150 })
        .withMessage('Address must be between 2 and 150 characters')
        .trim(),
    body('city')
        .notEmpty()
        .withMessage('City is required')
        .isString()
        .isLength({ min: CITY_MINIMUM_LENGTH, max: CITY_MAXIMUM_LENGTH })
        .withMessage(`City must be between ${CITY_MINIMUM_LENGTH} and ${CITY_MAXIMUM_LENGTH} characters`)
        .trim(),
    body('country')
        .notEmpty()
        .withMessage('Country is required')
        .isString()
        .isLength({ min: COUNTRY_MINIMUM_LENGTH, max: COUNTRY_MAXIMUM_LENGTH })
        .withMessage(
            `Country must be between ${COUNTRY_MINIMUM_LENGTH} and ${COUNTRY_MAXIMUM_LENGTH} characters`,
        )
        .trim(),
    body('deliveryTime')
        .optional()
        .isInt({
            min: MINIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES,
            max: MAXIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES,
        })
        .withMessage(
            `Delivery time must be between ${MINIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES} and ${MAXIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES} minutes`,
        )
        .toInt(),
    body('phone')
        .optional({ values: 'falsy' })
        .isNumeric()
        .withMessage('Phone number must be numeric')
        .isLength({ min: PHONE_NUMBER_LENGTH, max: PHONE_NUMBER_LENGTH })
        .withMessage(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits`)
        .trim()
        .toInt(),
    body('image').optional().isString().trim(),
];

export const updateBranchValidator: ValidationChain[] = [
    body('name')
        .optional()
        .isString()
        .isLength({ min: NAME_MINIMUM_LENGTH, max: NAME_MAXIMUM_LENGTH })
        .withMessage(
            `Branch name must be between ${NAME_MINIMUM_LENGTH} and ${NAME_MAXIMUM_LENGTH} characters`,
        )
        .trim(),
    body('address')
        .optional()
        .isString()
        .isLength({ min: 2, max: 150 })
        .withMessage('Address must be between 2 and 150 characters')
        .trim(),
    body('city')
        .optional()
        .isString()
        .isLength({ min: CITY_MINIMUM_LENGTH, max: CITY_MAXIMUM_LENGTH })
        .withMessage(`City must be between ${CITY_MINIMUM_LENGTH} and ${CITY_MAXIMUM_LENGTH} characters`)
        .trim(),
    body('country')
        .optional()
        .isString()
        .isLength({ min: COUNTRY_MINIMUM_LENGTH, max: COUNTRY_MAXIMUM_LENGTH })
        .withMessage(
            `Country must be between ${COUNTRY_MINIMUM_LENGTH} and ${COUNTRY_MAXIMUM_LENGTH} characters`,
        )
        .trim(),
    body('deliveryTime')
        .optional()
        .isInt({
            min: MINIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES,
            max: MAXIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES,
        })
        .withMessage(
            `Delivery time must be between ${MINIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES} and ${MAXIMUM_PRODUCT_DELIVERY_TIME_IN_MINUTES} minutes`,
        )
        .toInt(),
    body('phone')
        .optional({ values: 'falsy' })
        .isNumeric()
        .withMessage('Phone number must be numeric')
        .isLength({ min: PHONE_NUMBER_LENGTH, max: PHONE_NUMBER_LENGTH })
        .withMessage(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits`)
        .trim()
        .toInt(),
    body('image').optional().isString().trim(),
];

export const getBranchStaffQueryValidator: ValidationChain[] = [
    ...paginationValidator,
    query('search').optional().isString().trim().isLength({ max: SEARCH_KEY_LENGTH }),
    query('role')
        .optional()
        .isIn(['branchAdmin', 'branchExecutive'])
        .withMessage('role must be branchAdmin or branchExecutive'),
];

export const createBranchStaffValidator: ValidationChain[] = [
    body('name')
        .notEmpty()
        .withMessage('Staff name is required')
        .isString()
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('Staff name must be between 1 and 50 characters'),
    body('email').notEmpty().withMessage('Email is required').isEmail().toLowerCase().trim(),
    body('password')
        .notEmpty()
        .withMessage('Password is required')
        .isString()
        .isLength({ min: 4, max: 50 })
        .withMessage('Password must be between 4 and 50 characters'),
    body('phone')
        .optional({ values: 'falsy' })
        .isNumeric()
        .isLength({ min: PHONE_NUMBER_LENGTH, max: PHONE_NUMBER_LENGTH })
        .withMessage(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits`)
        .toInt(),
    body('role')
        .notEmpty()
        .withMessage('Role is required')
        .isIn(['branchAdmin', 'branchExecutive'])
        .withMessage('Role must be branchAdmin or branchExecutive'),
];

export const updateBranchStaffValidator: ValidationChain[] = [
    body('name')
        .optional()
        .isString()
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('Staff name must be between 1 and 50 characters'),
    body('phone')
        .optional({ values: 'falsy' })
        .isNumeric()
        .isLength({ min: PHONE_NUMBER_LENGTH, max: PHONE_NUMBER_LENGTH })
        .withMessage(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits`)
        .toInt(),
    body('role')
        .optional()
        .isIn(['branchAdmin', 'branchExecutive'])
        .withMessage('Role must be branchAdmin or branchExecutive'),
];
