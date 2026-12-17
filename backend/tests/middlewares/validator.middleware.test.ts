import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { RequestValidationError } from '../../src/errors';
import { validateRequest } from '../../src/middlewares/validator.middleware';

describe('validateRequest middleware', () => {
    const schemaMiddleware = validateRequest({
        params: z.object({ id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id') }),
        query: z.object({ page: z.coerce.number().int().min(1).default(1) }),
        body: z.object({ name: z.string().trim().min(2) }).strict(),
    });

    test('parses valid params, query, and body cleanly and calls next()', () => {
        const req = {
            params: { id: '507f1f77bcf86cd799439011' },
            query: { page: '3' },
            body: { name: '  Restro  ' },
        } as unknown as Request;
        const next = jest.fn() as NextFunction;

        schemaMiddleware(req, {} as Response, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(req.query.page).toBe(3);
        expect(req.body).toEqual({ name: 'Restro' });
    });

    test('aggregates Zod issues across params, query, and body into RequestValidationError', () => {
        const req = {
            params: { id: 'not-an-id' },
            query: { page: '0' },
            body: { name: 'x', extra: true },
        } as unknown as Request;
        const next = jest.fn() as NextFunction;

        let caught: unknown;
        try {
            schemaMiddleware(req, {} as Response, next);
        } catch (err) {
            caught = err;
        }

        expect(caught).toBeInstanceOf(RequestValidationError);
        const validationErr = caught as RequestValidationError;
        expect(validationErr.statusCode).toBe(400);
        expect(validationErr.errors.length).toBeGreaterThanOrEqual(3);
        expect(next).not.toHaveBeenCalled();
    });
});
