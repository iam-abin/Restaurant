import 'reflect-metadata';
import { EventEmitter } from 'events';
import { NextFunction, Request, Response } from 'express';
import { createEventLoggerMiddleware } from '../../src/middlewares/event-logger.middleware';
import { UserRole } from '../../src/types';

describe('createEventLoggerMiddleware', () => {
    const createReqRes = (method: string, currentUser?: Request['currentUser']) => {
        const req = {
            method,
            originalUrl: '/api/v1/restaurant/branches',
            body: { name: 'Downtown' },
            params: {},
            query: {},
            ip: '127.0.0.1',
            get: () => 'jest-agent',
            currentUser,
        } as unknown as Request;

        const emitter = new EventEmitter();
        const res = emitter as unknown as Response & EventEmitter;
        res.statusCode = 201;
        res.json = jest.fn().mockReturnValue(res);

        return { req, res };
    };

    it('records mutating company user actions on response finish', () => {
        const mockService = { recordHttpAction: jest.fn().mockResolvedValue(undefined) };
        const middleware = createEventLoggerMiddleware(mockService as never);
        const { req, res } = createReqRes('POST', {
            userId: 'company-1',
            role: UserRole.SUPER_ADMIN,
            userType: 'company',
            userName: 'Super Admin',
            userEmail: 'super@restro.com',
        });
        const next = jest.fn() as NextFunction;

        middleware(req, res, next);
        expect(next).toHaveBeenCalledTimes(1);

        res.json({ data: { name: 'Downtown' } });
        res.emit('finish');

        expect(mockService.recordHttpAction).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: 'company-1',
                userName: 'Super Admin',
                userRole: UserRole.SUPER_ADMIN,
                method: 'POST',
                statusCode: 201,
                outcome: 'success',
                responseBody: { data: { name: 'Downtown' } },
            }),
        );
    });

    it('skips customer actions and GET read requests', () => {
        const mockService = { recordHttpAction: jest.fn().mockResolvedValue(undefined) };
        const middleware = createEventLoggerMiddleware(mockService as never);
        const next = jest.fn() as NextFunction;

        const customerPost = createReqRes('POST', {
            userId: 'cust-1',
            role: UserRole.USER,
            userType: 'customer',
        });
        middleware(customerPost.req, customerPost.res, next);
        customerPost.res.emit('finish');

        const companyGet = createReqRes('GET', {
            userId: 'company-1',
            role: UserRole.ADMIN,
            userType: 'company',
        });
        middleware(companyGet.req, companyGet.res, next);
        companyGet.res.emit('finish');

        expect(mockService.recordHttpAction).not.toHaveBeenCalled();
    });
});
