import { NextFunction, Request, Response } from 'express';
import Redis from 'ioredis';
import { rateLimiter, RedisRateLimitStore } from '../../src/middlewares/rate-limiter';
import { REDIS_APP_PREFIX, REDIS_RATE_LIMIT_PREFIX } from '../../src/constants';
import { redisClient } from '../../src/config/redis';

describe('rateLimiter & RedisRateLimitStore', () => {
    const createMockRedis = (status: string = 'ready') =>
        ({
            status,
            eval: jest.fn(),
            get: jest.fn(),
            pttl: jest.fn(),
            del: jest.fn(),
        }) as unknown as jest.Mocked<Redis>;

    const createMockReqRes = (
        options: {
            userId?: string;
            ip?: string;
            method?: string;
            baseUrl?: string;
            routePath?: string;
        } = {},
    ) => {
        const {
            userId,
            ip = '127.0.0.1',
            method = 'POST',
            baseUrl = '/api/v1/cart',
            routePath = '/',
        } = options;

        const req = {
            ip,
            method,
            baseUrl,
            path: routePath,
            route: { path: routePath },
            headers: {},
            app: { get: jest.fn().mockReturnValue(1) },
            currentUser: userId ? { userId, role: 'user' } : undefined,
        } as unknown as Request;

        const res = {
            statusCode: 200,
            headersSent: false,
            writableEnded: false,
            setHeader: jest.fn(),
            status: jest.fn().mockReturnThis(),
            send: jest.fn().mockReturnThis(),
            on: jest.fn(),
        } as unknown as Response;

        const next = jest.fn() as NextFunction;
        return { req, res, next };
    };

    test('configures shared redisClient with REDIS_APP_PREFIX as keyPrefix', () => {
        expect(REDIS_APP_PREFIX).toBe('restro');
        expect(REDIS_RATE_LIMIT_PREFIX).toBe('rl');
        expect(redisClient.options.keyPrefix).toBe('restro:');
    });

    test('RedisRateLimitStore increments, gets, decrements, and resets keys in Redis', async () => {
        const mockRedis = createMockRedis('ready');
        mockRedis.eval.mockResolvedValueOnce([1, 60000]);
        mockRedis.get.mockResolvedValueOnce('3');
        mockRedis.pttl.mockResolvedValueOnce(45000);
        mockRedis.eval.mockResolvedValueOnce(2);
        mockRedis.del.mockResolvedValueOnce(1);

        const store = new RedisRateLimitStore(mockRedis);
        store.init({ windowMs: 60000 } as never);

        const incResult = await store.increment('POST:/api/v1/cart:user:user-123');
        expect(incResult.totalHits).toBe(1);
        expect(incResult.resetTime).toBeInstanceOf(Date);
        expect(mockRedis.eval).toHaveBeenCalledWith(
            expect.any(String),
            1,
            'rl:POST:/api/v1/cart:user:user-123',
            '60000',
        );

        const getResult = await store.get('POST:/api/v1/cart:user:user-123');
        expect(getResult?.totalHits).toBe(3);
        expect(getResult?.resetTime).toBeInstanceOf(Date);

        await store.decrement('POST:/api/v1/cart:user:user-123');
        expect(mockRedis.eval).toHaveBeenLastCalledWith(
            expect.any(String),
            1,
            'rl:POST:/api/v1/cart:user:user-123',
        );

        await store.resetKey('POST:/api/v1/cart:user:user-123');
        expect(mockRedis.del).toHaveBeenCalledWith('rl:POST:/api/v1/cart:user:user-123');
    });

    test('uses Redis by route and IP for unauthenticated (pre-login) requests', async () => {
        const mockRedis = createMockRedis('ready');
        mockRedis.eval.mockResolvedValueOnce([1, 60000]).mockResolvedValueOnce([2, 59000]);

        const limiter = rateLimiter({
            windowMs: 60000,
            limit: 1,
            client: mockRedis,
        });

        const first = createMockReqRes({
            ip: '10.0.0.1',
            method: 'POST',
            baseUrl: '/api/v1/auth',
            routePath: '/signin',
        });
        await limiter(first.req, first.res, first.next);
        expect(first.next).toHaveBeenCalledTimes(1);
        expect(first.res.status).not.toHaveBeenCalled();

        const second = createMockReqRes({
            ip: '10.0.0.1',
            method: 'POST',
            baseUrl: '/api/v1/auth',
            routePath: '/signin',
        });
        await limiter(second.req, second.res, second.next);
        expect(second.next).not.toHaveBeenCalled();
        expect(second.res.status).toHaveBeenCalledWith(429);
        expect(mockRedis.eval).toHaveBeenCalledWith(
            expect.any(String),
            1,
            'rl:POST:/api/v1/auth/signin:ip:10.0.0.1',
            '60000',
        );
    });

    test('uses Redis by route and userId for authenticated (post-login) requests', async () => {
        const mockRedis = createMockRedis('ready');
        mockRedis.eval.mockResolvedValueOnce([1, 60000]).mockResolvedValueOnce([2, 59000]);

        const limiter = rateLimiter({
            windowMs: 60000,
            limit: 1,
            client: mockRedis,
        });

        const first = createMockReqRes({
            userId: 'user-abc',
            ip: '10.0.0.1',
            method: 'POST',
            baseUrl: '/api/v1/order',
            routePath: '/payment/checkout',
        });
        await limiter(first.req, first.res, first.next);
        expect(first.next).toHaveBeenCalledTimes(1);
        expect(first.res.status).not.toHaveBeenCalled();

        const second = createMockReqRes({
            userId: 'user-abc',
            ip: '10.0.0.2',
            method: 'POST',
            baseUrl: '/api/v1/order',
            routePath: '/payment/checkout',
        });
        await limiter(second.req, second.res, second.next);
        expect(second.next).not.toHaveBeenCalled();
        expect(second.res.status).toHaveBeenCalledWith(429);
        expect(mockRedis.eval).toHaveBeenCalledWith(
            expect.any(String),
            1,
            'rl:POST:/api/v1/order/payment/checkout:user:user-abc',
            '60000',
        );
    });

    test('uses rl:global prefix when perRoute is false', async () => {
        const mockRedis = createMockRedis('ready');
        mockRedis.eval.mockResolvedValueOnce([1, 60000]);

        const limiter = rateLimiter({
            windowMs: 60000,
            limit: 100,
            perRoute: false,
            client: mockRedis,
        });

        const reqRes = createMockReqRes({ ip: '10.0.0.5', method: 'GET', baseUrl: '', routePath: '/health' });
        await limiter(reqRes.req, reqRes.res, reqRes.next);

        expect(reqRes.next).toHaveBeenCalledTimes(1);
        expect(mockRedis.eval).toHaveBeenCalledWith(expect.any(String), 1, 'rl:global:ip:10.0.0.5', '60000');
    });

    test('falls back to MemoryStore for both pre-login IP and post-login userId when Redis server is down', async () => {
        const mockRedis = createMockRedis('reconnecting');
        const limiter = rateLimiter({
            windowMs: 60000,
            limit: 1,
            client: mockRedis,
        });

        const preLogin1 = createMockReqRes({ ip: '10.0.0.9', baseUrl: '/api/v1/auth', routePath: '/signin' });
        await limiter(preLogin1.req, preLogin1.res, preLogin1.next);
        expect(preLogin1.next).toHaveBeenCalledTimes(1);

        const preLogin2 = createMockReqRes({ ip: '10.0.0.9', baseUrl: '/api/v1/auth', routePath: '/signin' });
        await limiter(preLogin2.req, preLogin2.res, preLogin2.next);
        expect(preLogin2.res.status).toHaveBeenCalledWith(429);

        const postLogin1 = createMockReqRes({
            userId: 'user-xyz',
            ip: '10.0.0.9',
            baseUrl: '/api/v1/cart',
            routePath: '/',
        });
        await limiter(postLogin1.req, postLogin1.res, postLogin1.next);
        expect(postLogin1.next).toHaveBeenCalledTimes(1);

        const postLogin2 = createMockReqRes({
            userId: 'user-xyz',
            ip: '10.0.0.10',
            baseUrl: '/api/v1/cart',
            routePath: '/',
        });
        await limiter(postLogin2.req, postLogin2.res, postLogin2.next);
        expect(postLogin2.res.status).toHaveBeenCalledWith(429);

        expect(mockRedis.eval).not.toHaveBeenCalled();
    });

    test('falls back to MemoryStore when Redis errors out mid-request', async () => {
        const mockRedis = createMockRedis('ready');
        mockRedis.eval.mockRejectedValue(new Error('Connection is closed'));

        const limiter = rateLimiter({
            windowMs: 60000,
            limit: 1,
            client: mockRedis,
        });

        const first = createMockReqRes({ userId: 'user-err' });
        await limiter(first.req, first.res, first.next);
        expect(first.next).toHaveBeenCalledTimes(1);
        expect(first.res.status).not.toHaveBeenCalled();

        const second = createMockReqRes({ userId: 'user-err' });
        await limiter(second.req, second.res, second.next);
        expect(second.next).not.toHaveBeenCalled();
        expect(second.res.status).toHaveBeenCalledWith(429);
    });
});
