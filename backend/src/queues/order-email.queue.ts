import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { createBullMqConnection } from '../config/redis';
import { ORDER_EMAIL_QUEUE_NAME, ORDER_RECEIPT_EMAIL_JOB, REDIS_QUEUE_PREFIX } from '../constants';
import { IOrderReceiptTemplateData } from '../templates/order-receipt-email';
import { NodeEnvironment } from '../types';
import { checkNodeEnvironment, winstonLogError } from '../utils';

export interface IOrderReceiptEmailJobData extends IOrderReceiptTemplateData {
    recipientEmail: string;
}

let queueConnection: Redis | null = null;
let orderEmailQueue: Queue<IOrderReceiptEmailJobData> | null = null;

/**
 * Returns (and lazily initializes) the BullMQ Queue for order receipt emails.
 */
export const getOrderEmailQueue = (): Queue<IOrderReceiptEmailJobData> => {
    if (orderEmailQueue) return orderEmailQueue;

    queueConnection = createBullMqConnection({ enableOfflineQueue: false });
    orderEmailQueue = new Queue<IOrderReceiptEmailJobData>(ORDER_EMAIL_QUEUE_NAME, {
        connection: queueConnection,
        prefix: REDIS_QUEUE_PREFIX,
        defaultJobOptions: {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 5000,
            },
            removeOnComplete: { count: 200 },
            removeOnFail: { count: 500 },
        },
    });

    orderEmailQueue.on('error', (error: Error): void => {
        winstonLogError(error, 'Order email queue error');
    });

    return orderEmailQueue;
};

/**
 * Enqueues an order receipt email job on BullMQ with deterministic jobId per order.
 * Fails open (logs without throwing) so order placement or webhook fulfillment never breaks if Redis is down.
 */
export const enqueueOrderReceiptEmail = async (
    payload: IOrderReceiptEmailJobData,
    queueOverride?: Pick<Queue<IOrderReceiptEmailJobData>, 'add'>,
    jobIdOverride?: string,
): Promise<boolean> => {
    if (
        !queueOverride &&
        (checkNodeEnvironment(NodeEnvironment.TEST) || process.env.NODE_ENV === NodeEnvironment.TEST)
    ) {
        return false;
    }

    try {
        const queue = queueOverride ?? getOrderEmailQueue();

        if (!queueOverride && queueConnection) {
            if (queueConnection.status === 'wait') {
                await queueConnection.connect();
            }
            if (queueConnection.status !== 'ready') {
                winstonLogError(
                    new Error(`Redis queue connection not ready (status=${queueConnection.status})`),
                    `Skipped enqueueing order receipt email for orderId=${payload.orderId}`,
                );
                return false;
            }
        }

        await queue.add(ORDER_RECEIPT_EMAIL_JOB, payload, {
            jobId: jobIdOverride || `order-receipt-${payload.orderId}`,
        });
        return true;
    } catch (error: unknown) {
        const err = error instanceof Error ? error : new Error(String(error));
        winstonLogError(err, `Failed to enqueue order receipt email for orderId=${payload.orderId}`);
        return false;
    }
};

/**
 * Gracefully closes the BullMQ order email queue and its dedicated Redis connection.
 */
export const closeOrderEmailQueue = async (): Promise<void> => {
    if (orderEmailQueue) {
        await orderEmailQueue.close().catch(() => undefined);
        orderEmailQueue = null;
    }
    if (queueConnection) {
        if (queueConnection.status === 'ready' || queueConnection.status === 'connect') {
            await queueConnection.quit().catch(() => undefined);
        } else {
            queueConnection.disconnect();
        }
        queueConnection = null;
    }
};
