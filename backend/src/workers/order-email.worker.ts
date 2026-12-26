import { Job, Worker } from 'bullmq';
import Redis from 'ioredis';
import { createBullMqConnection } from '../config/redis';
import { ORDER_EMAIL_QUEUE_NAME, REDIS_QUEUE_PREFIX } from '../constants';
import { IOrderReceiptEmailJobData } from '../queues';
import { getOrderReceiptEmailTemplate } from '../templates/order-receipt-email';
import { NodeEnvironment } from '../types';
import { checkNodeEnvironment, sendEmail, winstonLogError, winstonLogInfo } from '../utils';

let workerConnection: Redis | null = null;
let orderEmailWorker: Worker<IOrderReceiptEmailJobData> | null = null;

/**
 * Processes a single BullMQ order receipt email job.
 */
export const processOrderReceiptEmailJob = async (
    job: Pick<Job<IOrderReceiptEmailJobData>, 'id' | 'data'>,
): Promise<void> => {
    const { recipientEmail, orderId } = job.data;
    if (!recipientEmail) {
        throw new Error(`Missing recipient email for order receipt job id=${job.id ?? 'unknown'}`);
    }

    const template = getOrderReceiptEmailTemplate(job.data);
    await sendEmail(recipientEmail, template);
    winstonLogInfo(
        `Sent order receipt email to=${recipientEmail} for orderId=${orderId} (jobId=${job.id ?? 'unknown'})`,
    );
};

/**
 * Starts the BullMQ Worker that processes order receipt emails in the background.
 */
export const startOrderEmailWorker = (): Worker<IOrderReceiptEmailJobData> | null => {
    if (checkNodeEnvironment(NodeEnvironment.TEST)) {
        return null;
    }
    if (orderEmailWorker) {
        return orderEmailWorker;
    }

    workerConnection = createBullMqConnection({ enableOfflineQueue: true });
    orderEmailWorker = new Worker<IOrderReceiptEmailJobData>(
        ORDER_EMAIL_QUEUE_NAME,
        async (job) => {
            await processOrderReceiptEmailJob(job);
        },
        {
            connection: workerConnection,
            prefix: REDIS_QUEUE_PREFIX,
            concurrency: 5,
        },
    );

    orderEmailWorker.on('ready', (): void => {
        winstonLogInfo(`BullMQ worker listening on queue "${ORDER_EMAIL_QUEUE_NAME}"`);
    });

    orderEmailWorker.on('failed', (job, error: Error): void => {
        winstonLogError(
            error,
            `Order receipt email job failed id=${job?.id ?? 'unknown'} orderId=${job?.data?.orderId ?? 'unknown'}`,
        );
    });

    orderEmailWorker.on('error', (error: Error): void => {
        winstonLogError(error, 'Order email worker error');
    });

    return orderEmailWorker;
};

/**
 * Gracefully stops the BullMQ order email worker and closes its Redis connection.
 */
export const closeOrderEmailWorker = async (): Promise<void> => {
    if (orderEmailWorker) {
        await orderEmailWorker.close().catch(() => undefined);
        orderEmailWorker = null;
    }
    if (workerConnection) {
        if (workerConnection.status === 'ready' || workerConnection.status === 'connect') {
            await workerConnection.quit().catch(() => undefined);
        } else {
            workerConnection.disconnect();
        }
        workerConnection = null;
    }
};
