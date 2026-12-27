import express, { Express } from 'express';
import 'express-async-errors';
import Redis from 'ioredis';
import request from 'supertest';
import { errorHandler } from '../../src/middlewares/error-handler.middleware';
import { UserRole } from '../../src/types';
import {
    IDEMPOTENCY_KEY_HEADER,
    IDEMPOTENCY_REPLAYED_HEADER,
    idempotencyMiddleware,
    IdempotencyStore,
} from '../../src/middlewares/idempotency.middleware';

jest.mock('../../src/config/redis', () => ({
    redisClient: { status: 'wait', on: jest.fn() },
    isRedisReady: (client: { status?: string }) => client?.status === 'ready',
}));

describe('idempotencyMiddleware & IdempotencyStore', () => {
    const createTestApp = (handler: jest.Mock): Express => {
        const app = express();
        app.use(express.json());
        app.use((req, _res, next) => {
            const userHeader = req.get('x-test-user');
            if (userHeader) {
                req.currentUser = {
                    userId: userHeader,
                    role: UserRole.USER,
                    userType: 'customer',
                    sessionId: 's1',
                };
            }
            next();
        });
        app.post('/checkout', idempotencyMiddleware(), async (req, res) => {
            const result = await handler(req.body);
            res.status(201).json({ success: true, data: result });
        });
        app.use(errorHandler);
        return app;
    };

    test('passes through when Idempotency-Key header is omitted', async () => {
        const handler = jest.fn().mockResolvedValue({ orderId: 'ord-1' });
        const app = createTestApp(handler);

        const res1 = await request(app).post('/checkout').send({ restaurantId: 'r1' });
        const res2 = await request(app).post('/checkout').send({ restaurantId: 'r1' });

        expect(res1.status).toBe(201);
        expect(res2.status).toBe(201);
        expect(handler).toHaveBeenCalledTimes(2);
    });

    test('rejects malformed Idempotency-Key with 400', async () => {
        const handler = jest.fn();
        const app = createTestApp(handler);

        const res = await request(app)
            .post('/checkout')
            .set(IDEMPOTENCY_KEY_HEADER, 'bad key!')
            .send({ restaurantId: 'r1' });

        expect(res.status).toBe(400);
        expect(handler).not.toHaveBeenCalled();
    });

    test('replays 201 JSON response for matching Idempotency-Key and canonical payload, and isolates per user', async () => {
        const handler = jest
            .fn()
            .mockResolvedValueOnce({ orderId: 'ord-user-1' })
            .mockResolvedValueOnce({ orderId: 'ord-user-2' });
        const app = createTestApp(handler);

        const first = await request(app)
            .post('/checkout')
            .set('x-test-user', 'user-1')
            .set(IDEMPOTENCY_KEY_HEADER, 'checkout-key-0001')
            .send({ restaurantId: 'r1', paymentMethod: 'stripe' });
        expect(first.status).toBe(201);
        expect(first.body.data.orderId).toBe('ord-user-1');

        // Retry with reordered JSON keys
        const replay = await request(app)
            .post('/checkout')
            .set('x-test-user', 'user-1')
            .set(IDEMPOTENCY_KEY_HEADER, 'checkout-key-0001')
            .send({ paymentMethod: 'stripe', restaurantId: 'r1' });
        expect(replay.status).toBe(201);
        expect(replay.headers[IDEMPOTENCY_REPLAYED_HEADER.toLowerCase()]).toBe('true');
        expect(replay.body).toEqual(first.body);
        expect(handler).toHaveBeenCalledTimes(1);

        // Same key for a different user executes separately
        const otherUser = await request(app)
            .post('/checkout')
            .set('x-test-user', 'user-2')
            .set(IDEMPOTENCY_KEY_HEADER, 'checkout-key-0001')
            .send({ restaurantId: 'r1', paymentMethod: 'stripe' });
        expect(otherUser.status).toBe(201);
        expect(otherUser.body.data.orderId).toBe('ord-user-2');
        expect(handler).toHaveBeenCalledTimes(2);
    });

    test('returns 409 Conflict when Idempotency-Key is reused with a different payload', async () => {
        const handler = jest.fn().mockResolvedValue({ orderId: 'ord-1' });
        const app = createTestApp(handler);

        const first = await request(app)
            .post('/checkout')
            .set('x-test-user', 'user-1')
            .set(IDEMPOTENCY_KEY_HEADER, 'checkout-key-0002')
            .send({ restaurantId: 'r1', paymentMethod: 'stripe' });
        expect(first.status).toBe(201);

        const mismatch = await request(app)
            .post('/checkout')
            .set('x-test-user', 'user-1')
            .set(IDEMPOTENCY_KEY_HEADER, 'checkout-key-0002')
            .send({ restaurantId: 'r1', paymentMethod: 'cod' });
        expect(mismatch.status).toBe(409);
        expect(handler).toHaveBeenCalledTimes(1);
    });

    test('returns 409 Conflict for concurrent in-flight duplicate and releases lock on error', async () => {
        let resolveFirst!: (value: { orderId: string }) => void;
        let markEntered!: () => void;
        const handlerEntered = new Promise<void>((resolve) => {
            markEntered = resolve;
        });
        const firstPromise = new Promise<{ orderId: string }>((resolve) => {
            resolveFirst = resolve;
        });

        const handler = jest
            .fn()
            .mockImplementationOnce(() => {
                markEntered();
                return firstPromise;
            })
            .mockRejectedValueOnce(new Error('Transient failure'))
            .mockResolvedValueOnce({ orderId: 'ord-recovered' });
        const app = createTestApp(handler);

        // Supertest begins sending the request once .then() is attached
        const inflightPromise = request(app)
            .post('/checkout')
            .set('x-test-user', 'user-1')
            .set(IDEMPOTENCY_KEY_HEADER, 'checkout-key-0003')
            .send({ restaurantId: 'r1' })
            .then((res) => res);

        await handlerEntered;

        const concurrentDup = await request(app)
            .post('/checkout')
            .set('x-test-user', 'user-1')
            .set(IDEMPOTENCY_KEY_HEADER, 'checkout-key-0003')
            .send({ restaurantId: 'r1' });
        expect(concurrentDup.status).toBe(409);

        resolveFirst({ orderId: 'ord-done' });
        const completed = await inflightPromise;
        expect(completed.status).toBe(201);

        // Error case releases lock so subsequent retry with same key succeeds
        const failed = await request(app)
            .post('/checkout')
            .set('x-test-user', 'user-1')
            .set(IDEMPOTENCY_KEY_HEADER, 'checkout-key-0004')
            .send({ restaurantId: 'r1' });
        expect(failed.status).toBe(500);

        const retried = await request(app)
            .post('/checkout')
            .set('x-test-user', 'user-1')
            .set(IDEMPOTENCY_KEY_HEADER, 'checkout-key-0004')
            .send({ restaurantId: 'r1' });
        expect(retried.status).toBe(201);
        expect(retried.body.data.orderId).toBe('ord-recovered');
    });

    test('IdempotencyStore executes atomic Lua scripts when Redis client is ready', async () => {
        const mockRedis = {
            status: 'ready',
            eval: jest.fn(),
        } as unknown as jest.Mocked<Redis>;
        const store = new IdempotencyStore(mockRedis, 'idem:');

        mockRedis.eval.mockResolvedValueOnce([1, '']);
        const acquired = await store.acquire('k1', 'owner-1', 'hash-1', 60);
        expect(acquired.acquired).toBe(true);
        expect(mockRedis.eval).toHaveBeenCalledWith(
            expect.any(String),
            1,
            'idem:k1',
            expect.any(String),
            '60',
        );

        mockRedis.eval.mockResolvedValueOnce(1);
        if (acquired.acquired) {
            await store.complete('k1', acquired.rawRecord, 'owner-1', 'hash-1', 201, { ok: true }, 3600);
        }
        expect(mockRedis.eval).toHaveBeenCalledTimes(2);
    });
});
