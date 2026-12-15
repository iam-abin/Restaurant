import 'reflect-metadata';
import { NextFunction, Request, Response } from 'express';
import { RequestValidationError } from '../../src/errors';
import { validateRequest } from '../../src/middlewares';
import {
    addMenuSchema,
    checkoutOrderSchema,
    createBranchSchema,
    createCompanyUserSchema,
    mongoIdParamsSchema,
    paginationQuerySchema,
    phone10DigitSchema,
    searchFilterRestaurantSchema,
    signinSchema,
    strictPaginationQuerySchema,
    updateProfileSchema,
} from '../../src/validations';
import { UserRole } from '../../src/types';

describe('Zod reusable validators & validateRequest middleware', () => {
    const mockRes = {} as Response;
    const mockNext = jest.fn() as NextFunction;

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('validates params, query, and body together and applies sanitized transforms', () => {
        const middleware = validateRequest({
            params: mongoIdParamsSchema('restaurantId'),
            query: paginationQuerySchema,
            body: checkoutOrderSchema,
        });

        const req = {
            params: { restaurantId: ' 507f1f77bcf86cd799439011 ' },
            query: { page: '2', limit: '' },
            body: { restaurantId: '507f1f77bcf86cd799439022' },
        } as unknown as Request;

        middleware(req, mockRes, mockNext);

        expect(mockNext).toHaveBeenCalledTimes(1);
        expect(req.params.restaurantId).toBe('507f1f77bcf86cd799439011');
        expect(req.query).toEqual({ page: 2, limit: undefined });
        expect(req.body).toEqual({ restaurantId: '507f1f77bcf86cd799439022' });
    });

    it('rejects unrecognized keys on strict schemas and serializes RequestValidationError', () => {
        const middleware = validateRequest({ body: signinSchema });
        const req = {
            params: {},
            query: {},
            body: {
                email: 'USER@EXAMPLE.COM',
                password: 'secret',
                role: UserRole.USER,
                extraField: 'unexpected',
            },
        } as unknown as Request;

        try {
            middleware(req, mockRes, mockNext);
            fail('Expected RequestValidationError');
        } catch (err) {
            expect(err).toBeInstanceOf(RequestValidationError);
            const validationErr = err as RequestValidationError;
            expect(validationErr.statusCode).toBe(400);
            expect(validationErr.serializeErrors().length).toBeGreaterThan(0);
        }
    });

    it('coerces multipart numbers/booleans and enforces salePrice <= price on addMenuSchema', () => {
        const valid = addMenuSchema.safeParse({
            name: 'Burger',
            description: 'Freshly grilled classic patty',
            cuisine: 'American',
            price: '200',
            salePrice: '150',
            featured: 'true',
        });
        expect(valid.success).toBe(true);
        if (valid.success) {
            expect(valid.data.price).toBe(200);
            expect(valid.data.salePrice).toBe(150);
            expect(valid.data.featured).toBe(true);
        }

        const invalidPrice = addMenuSchema.safeParse({
            name: 'Burger',
            cuisine: 'American',
            price: '100',
            salePrice: '150',
            featured: false,
        });
        expect(invalidPrice.success).toBe(false);
    });

    it('validates 10-digit phone numbers, profile, branch, and company user inputs', () => {
        expect(phone10DigitSchema.parse('9876543210')).toBe(9876543210);
        expect(phone10DigitSchema.safeParse('12345').success).toBe(false);

        const profileValid = updateProfileSchema.safeParse({
            name: 'Abin',
            phone: '9876543210',
            address: 'Usmanpura',
            city: 'Ahmedabad',
            country: 'India',
            image: '',
        });
        expect(profileValid.success).toBe(true);
        if (profileValid.success) {
            expect(profileValid.data.phone).toBe(9876543210);
            expect(profileValid.data.image).toBeUndefined();
        }

        const branchValid = createBranchSchema.safeParse({
            name: 'Restro CG Road',
            address: '101 CG Road',
            city: 'Ahmedabad',
            country: 'India',
            deliveryTime: '25',
            phone: '',
        });
        expect(branchValid.success).toBe(true);

        const superAdminCreateAttempt = createCompanyUserSchema.safeParse({
            name: 'Rogue',
            email: 'rogue@restro.com',
            password: 'password123',
            role: UserRole.SUPER_ADMIN,
        });
        expect(superAdminCreateAttempt.success).toBe(false);

        const searchFilterValid = searchFilterRestaurantSchema.safeParse({
            searchText: '',
            selectedCuisines: 'Pizza,Burger',
            page: '1',
        });
        expect(searchFilterValid.success).toBe(true);

        const strictPaginationFail = strictPaginationQuerySchema.safeParse({
            page: '1',
            unknownQueryParam: 'bad',
        });
        expect(strictPaginationFail.success).toBe(false);
    });
});
