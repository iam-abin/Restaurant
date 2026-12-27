import { NextFunction, Request, Response } from 'express';
import Redis from 'ioredis';
import {
    emailOperationRateLimiter,
    rateLimiter,
    RedisRateLimitStore,
} from '../../src/middlewares/rate-limiter.middleware';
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
            body?: Record<string, unknown>;
        } = {},
    ) => {
        const {
            userId,
            ip = '127.0.0.1',
            method = 'POST',
            baseUrl = '/api/v1/cart',
            routePath = '/',
            body = {},
        } = options;

        const req = {
            ip,
            method,
            baseUrl,
            path: routePath,
            route: { path: routePath },
            body,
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

    test('uses normalized ip+email keys for pre-login operations when keyBy is ip+email', async () => {
        const mockRedis = createMockRedis('ready');
        mockRedis.eval
            .mockResolvedValueOnce([1, 60000])
            .mockResolvedValueOnce([2, 59000])
            .mockResolvedValueOnce([1, 60000])
            .mockResolvedValueOnce([1, 60000]);

        const limiter = rateLimiter({
            windowMs: 60000,
            limit: 1,
            keyBy: 'ip+email',
            client: mockRedis,
        });

        const first = createMockReqRes({
            ip: '10.0.0.1',
            baseUrl: '/api/v1/auth',
            routePath: '/signin',
            body: { email: '  Alice@Example.com ' },
        });
        await limiter(first.req, first.res, first.next);
        expect(first.next).toHaveBeenCalledTimes(1);

        const secondSameIpEmail = createMockReqRes({
            ip: '10.0.0.1',
            baseUrl: '/api/v1/auth',
            routePath: '/signin',
            body: { email: 'alice@example.com' },
        });
        await limiter(secondSameIpEmail.req, secondSameIpEmail.res, secondSameIpEmail.next);
        expect(secondSameIpEmail.next).not.toHaveBeenCalled();
        expect(secondSameIpEmail.res.status).toHaveBeenCalledWith(429);
        expect(mockRedis.eval).toHaveBeenNthCalledWith(
            1,
            expect.any(String),
            1,
            'rl:POST:/api/v1/auth/signin:ip:10.0.0.1:email:alice@example.com',
            '60000',
        );

        const differentEmailSameIp = createMockReqRes({
            ip: '10.0.0.1',
            baseUrl: '/api/v1/auth',
            routePath: '/signin',
            body: { email: 'bob@example.com' },
        });
        await limiter(differentEmailSameIp.req, differentEmailSameIp.res, differentEmailSameIp.next);
        expect(differentEmailSameIp.next).toHaveBeenCalledTimes(1);
        expect(mockRedis.eval).toHaveBeenNthCalledWith(
            3,
            expect.any(String),
            1,
            'rl:POST:/api/v1/auth/signin:ip:10.0.0.1:email:bob@example.com',
            '60000',
        );

        const missingEmail = createMockReqRes({
            ip: '10.0.0.1',
            baseUrl: '/api/v1/auth',
            routePath: '/password/forgot',
            body: {},
        });
        await limiter(missingEmail.req, missingEmail.res, missingEmail.next);
        expect(missingEmail.next).toHaveBeenCalledTimes(1);
        expect(mockRedis.eval).toHaveBeenNthCalledWith(
            4,
            expect.any(String),
            1,
            'rl:POST:/api/v1/auth/password/forgot:ip:10.0.0.1:email:_missing',
            '60000',
        );
    });

    test('prefers userId over ip+email when caller is already authenticated', async () => {
        const mockRedis = createMockRedis('ready');
        mockRedis.eval.mockResolvedValueOnce([1, 60000]);

        const limiter = rateLimiter({
            windowMs: 60000,
            limit: 5,
            keyBy: 'ip+email',
            client: mockRedis,
        });

        const reqRes = createMockReqRes({
            userId: 'user-99',
            ip: '10.0.0.5',
            baseUrl: '/api/v1/support',
            routePath: '/contact',
            body: { email: 'user99@example.com' },
        });
        await limiter(reqRes.req, reqRes.res, reqRes.next);

        expect(reqRes.next).toHaveBeenCalledTimes(1);
        expect(mockRedis.eval).toHaveBeenCalledWith(
            expect.any(String),
            1,
            'rl:POST:/api/v1/support/contact:user:user-99',
            '60000',
        );
    });

    test('uses normalized email-only keys across rotating IPs when keyBy is email', async () => {
        const mockRedis = createMockRedis('ready');
        mockRedis.eval
            .mockResolvedValueOnce([1, 60000])
            .mockResolvedValueOnce([2, 59000])
            .mockResolvedValueOnce([1, 60000]);

        const limiter = rateLimiter({
            windowMs: 60000,
            limit: 1,
            keyBy: 'email',
            client: mockRedis,
        });

        const first = createMockReqRes({
            ip: '10.0.0.1',
            baseUrl: '/api/v1/auth',
            routePath: '/password/forgot',
            body: { email: ' Target@Example.com ' },
        });
        await limiter(first.req, first.res, first.next);
        expect(first.next).toHaveBeenCalledTimes(1);

        const secondDifferentIpSameEmail = createMockReqRes({
            ip: '10.0.0.2',
            baseUrl: '/api/v1/auth',
            routePath: '/password/forgot',
            body: { email: 'target@example.com' },
        });
        await limiter(
            secondDifferentIpSameEmail.req,
            secondDifferentIpSameEmail.res,
            secondDifferentIpSameEmail.next,
        );
        expect(secondDifferentIpSameEmail.next).not.toHaveBeenCalled();
        expect(secondDifferentIpSameEmail.res.status).toHaveBeenCalledWith(429);
        expect(mockRedis.eval).toHaveBeenNthCalledWith(
            1,
            expect.any(String),
            1,
            'rl:POST:/api/v1/auth/password/forgot:email:target@example.com',
            '60000',
        );

        const missingEmail = createMockReqRes({
            ip: '10.0.0.3',
            baseUrl: '/api/v1/auth',
            routePath: '/password/forgot',
            body: {},
        });
        await limiter(missingEmail.req, missingEmail.res, missingEmail.next);
        expect(missingEmail.next).toHaveBeenCalledTimes(1);
        expect(mockRedis.eval).toHaveBeenNthCalledWith(
            3,
            expect.any(String),
            1,
            'rl:POST:/api/v1/auth/password/forgot:email:_missing:ip:10.0.0.3',
            '60000',
        );
    });

    test('emailOperationRateLimiter enforces 20 IP, 5 Email, and 3 IP+Email limits via MemoryStore fallback', async () => {
        const mockRedis = createMockRedis('reconnecting');
        const limiters = emailOperationRateLimiter({
            windowMs: 60000,
            actionLabel: 'contact requests',
            client: mockRedis,
        });
        expect(limiters).toHaveLength(3);

        const runStack = async (ip: string, email: string) => {
            const reqRes = createMockReqRes({
                ip,
                baseUrl: '/api/v1/support',
                routePath: '/contact',
                body: { email },
            });
            for (const mw of limiters) {
                (reqRes.next as jest.Mock).mockClear();
                await mw(reqRes.req, reqRes.res, reqRes.next);
                if ((reqRes.next as jest.Mock).mock.calls.length === 0) {
                    return reqRes;
                }
            }
            return reqRes;
        };

        // 3 attempts from 10.0.0.1 for victim@example.com succeed; 4th hits IP+Email limit (3)
        for (let i = 0; i < 3; i++) {
            const res = await runStack('10.0.0.1', 'victim@example.com');
            expect(res.next).toHaveBeenCalledTimes(1);
        }
        const fourthSameIpEmail = await runStack('10.0.0.1', 'victim@example.com');
        expect(fourthSameIpEmail.res.status).toHaveBeenCalledWith(429);

        // Switching to a second IP still enforces the 5-per-email cap:
        // Attempt 4 above already incremented email count to 4 before IP+Email rejected it,
        // so the 5th attempt passes and the 6th hits the Email-based limit (5).
        const fifthGlobalEmail = await runStack('10.0.0.2', 'victim@example.com');
        expect(fifthGlobalEmail.next).toHaveBeenCalledTimes(1);
        const sixthGlobalEmail = await runStack('10.0.0.2', 'victim@example.com');
        expect(sixthGlobalEmail.res.status).toHaveBeenCalledWith(429);
    });
});
