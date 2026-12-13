import { body, query, ValidationChain } from 'express-validator';
import { validateAllowedFields } from './allowed-fields.validation';
import { paginationValidator } from './pagination.validation';

const profileAllowedFields: string[] = ['name', 'address', 'city', 'country', 'image', 'phone'];

const NAME_MINIMUM_LENGTH: number = 1;
const NAME_MAXIMUM_LENGTH: number = 50;

const ADDRESS_MINIMUM_LENGTH: number = 1;
const ADDRESS_MAXIMUM_LENGTH: number = 50;

const CITY_MINIMUM_LENGTH: number = 2;
const CITY_MAXIMUM_LENGTH: number = 60;

const COUNTRY_MINIMUM_LENGTH: number = 2;
const COUNTRY_MAXIMUM_LENGTH: number = 60;

const PHONE_NUMBER_LENGTH: number = 10;

export const updateProfileRequestBodyValidator: ValidationChain[] = [
    body('image').optional().isString().withMessage('Image must be a string').trim(),
    body('name')
        .notEmpty()
        .withMessage('Name is required')
        .isString()
        .withMessage('Name must be a string')
        .trim()
        .isLength({ min: NAME_MINIMUM_LENGTH, max: NAME_MAXIMUM_LENGTH })
        .withMessage(`Name must be between ${NAME_MINIMUM_LENGTH} and ${NAME_MAXIMUM_LENGTH} characters long`)
        .escape(),
    body('phone')
        .notEmpty()
        .withMessage('Phone number is required')
        .isNumeric()
        .withMessage('Phone number must be numeric')
        .isLength({ min: PHONE_NUMBER_LENGTH, max: PHONE_NUMBER_LENGTH })
        .withMessage(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits`)
        .trim()
        .toInt(),
    body('address')
        .notEmpty()
        .withMessage('Address is required')
        .isString()
        .withMessage('Address must be a string')
        .isLength({ min: ADDRESS_MINIMUM_LENGTH, max: ADDRESS_MAXIMUM_LENGTH })
        .withMessage(
            `Address must be between ${ADDRESS_MINIMUM_LENGTH} and ${ADDRESS_MAXIMUM_LENGTH} characters long`,
        )
        .trim(),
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
    body('*').custom(validateAllowedFields(profileAllowedFields)),
];

export const getCustomersAdminQueryValidator: ValidationChain[] = [
    ...paginationValidator,
    query('search').optional().isString().trim().isLength({ max: 100 }),
    query('branchId')
        .optional({ values: 'falsy' })
        .isMongoId()
        .withMessage('branchId must be a valid Mongo ID'),
    query('status')
        .optional({ values: 'falsy' })
        .isIn(['active', 'blocked', 'verified', 'unverified'])
        .withMessage('Invalid customer status filter'),
];

export const getCustomerOrdersQueryValidator: ValidationChain[] = [
    ...paginationValidator,
    query('branchId')
        .optional({ values: 'falsy' })
        .isMongoId()
        .withMessage('branchId must be a valid Mongo ID'),
];

export const updateCustomerAdminValidator: ValidationChain[] = [
    body('name')
        .optional()
        .isString()
        .trim()
        .isLength({ min: NAME_MINIMUM_LENGTH, max: NAME_MAXIMUM_LENGTH })
        .withMessage(`Name must be between ${NAME_MINIMUM_LENGTH} and ${NAME_MAXIMUM_LENGTH} characters`),
    body('phone')
        .optional({ values: 'falsy' })
        .isNumeric()
        .isLength({ min: PHONE_NUMBER_LENGTH, max: PHONE_NUMBER_LENGTH })
        .withMessage(`Phone number must be exactly ${PHONE_NUMBER_LENGTH} digits`)
        .toInt(),
    body('isVerified').optional().isBoolean().withMessage('isVerified must be a boolean').toBoolean(),
    body('address').optional().isString().trim().isLength({ min: 1, max: 150 }),
    body('city')
        .optional()
        .isString()
        .trim()
        .isLength({ min: CITY_MINIMUM_LENGTH, max: CITY_MAXIMUM_LENGTH }),
    body('country')
        .optional()
        .isString()
        .trim()
        .isLength({ min: COUNTRY_MINIMUM_LENGTH, max: COUNTRY_MAXIMUM_LENGTH }),
];
