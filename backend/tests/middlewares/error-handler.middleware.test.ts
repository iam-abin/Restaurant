import { NextFunction, Request, Response } from 'express';
import { BadRequestError, InternalServerError } from '../../src/errors';

const mockWinstonLogError = jest.fn();

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        winstonLogError: (...args: unknown[]) => mockWinstonLogError(...args),
    };
});

import { errorHandler } from '../../src/middlewares/error-handler.middleware';

describe('errorHandler middleware', () => {
    const createMockRes = (): Response => {
        const res = {
            status: jest.fn().mockReturnThis(),
            send: jest.fn().mockReturnThis(),
            clearCookie: jest.fn().mockReturnThis(),
        };
        return res as unknown as Response;
    };

    const mockReq = {
        method: 'POST',
        originalUrl: '/api/v1/auth/signup',
    } as unknown as Request;

    const mockNext = jest.fn() as NextFunction;

    beforeEach(() => {
        mockWinstonLogError.mockClear();
    });

    it('logs unexpected third-party errors and hides raw message from client', () => {
        const res = createMockRes();
        const smtpError = new Error('Invalid login: 535-5.7.8 Username and Password not accepted. gsmtp');

        errorHandler(smtpError, mockReq, res, mockNext);

        expect(mockWinstonLogError).toHaveBeenCalledWith(smtpError, 'POST /api/v1/auth/signup');
        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.send).toHaveBeenCalledWith({
            errors: [
                {
                    success: false,
                    message: 'Something went wrong. Please try again later.',
                },
            ],
        });
    });

    it('returns sanitized CustomError message while still logging internal details', () => {
        const res = createMockRes();
        const err = new InternalServerError('Unable to send email at the moment. Please try again later.');

        errorHandler(err, mockReq, res, mockNext);

        expect(mockWinstonLogError).toHaveBeenCalledWith(err, 'POST /api/v1/auth/signup');
        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.send).toHaveBeenCalledWith({
            errors: [
                {
                    success: false,
                    message: 'Unable to send email at the moment. Please try again later.',
                },
            ],
        });
    });

    it('preserves domain validation messages for BadRequestError', () => {
        const res = createMockRes();
        const err = new BadRequestError('Invalid email address');

        errorHandler(err, mockReq, res, mockNext);

        expect(mockWinstonLogError).toHaveBeenCalledTimes(1);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.send).toHaveBeenCalledWith({
            errors: [{ success: false, message: 'Invalid email address' }],
        });
    });
});
