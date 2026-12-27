import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { createBullMqConnection } from '../config/redis';
import { REDIS_QUEUE_PREFIX, SIGNUP_EMAIL_QUEUE_NAME, SIGNUP_SUCCESS_EMAIL_JOB } from '../constants';
import { NodeEnvironment } from '../types';
import { checkNodeEnvironment, winstonLogError } from '../utils';

export interface ISignupSuccessEmailJobData {
    userId: string;
    name: string;
    email: string;
    role: string;
    authProvider: 'google';
}

let queueConnection: Redis | null = null;
let signupEmailQueue: Queue<ISignupSuccessEmailJobData> | null = null;

/**
 * Returns (and lazily initializes) the BullMQ Queue for signup-success emails.
 */
export const getSignupEmailQueue = (): Queue<ISignupSuccessEmailJobData> => {
    if (signupEmailQueue) return signupEmailQueue;

    queueConnection = createBullMqConnection({ enableOfflineQueue: false });
    signupEmailQueue = new Queue<ISignupSuccessEmailJobData>(SIGNUP_EMAIL_QUEUE_NAME, {
        connection: queueConnection,
        prefix: REDIS_QUEUE_PREFIX,
        defaultJobOptions: {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 5000,
            },
            removeOnComplete: { count: 100 },
            removeOnFail: { count: 500 },
        },
    });

    signupEmailQueue.on('error', (error: Error): void => {
        winstonLogError(error, 'Signup email queue error');
    });

    return signupEmailQueue;
};

/**
 * Enqueues a welcome / signup-success email job on BullMQ.
 * Fails open (logs without throwing) so signup is not aborted if Redis is temporarily unavailable.
 */
export const enqueueSignupSuccessEmail = async (
    payload: ISignupSuccessEmailJobData,
    queueOverride?: Pick<Queue<ISignupSuccessEmailJobData>, 'add'>,
): Promise<boolean> => {
    if (!queueOverride && checkNodeEnvironment(NodeEnvironment.TEST)) {
        return false;
    }

    try {
        const queue = queueOverride ?? getSignupEmailQueue();

        if (!queueOverride && queueConnection) {
            if (queueConnection.status === 'wait') {
                await queueConnection.connect();
            }
            if (queueConnection.status !== 'ready') {
                winstonLogError(
                    new Error(`Redis queue connection not ready (status=${queueConnection.status})`),
                    `Skipped enqueueing signup email for userId=${payload.userId}`,
                );
                return false;
            }
        }

        await queue.add(SIGNUP_SUCCESS_EMAIL_JOB, payload, {
            jobId: `google-signup-${payload.userId}`,
        });
        return true;
    } catch (error: unknown) {
        const err = error instanceof Error ? error : new Error(String(error));
        winstonLogError(err, `Failed to enqueue signup-success email for email=${payload.email}`);
        return false;
    }
};

/**
 * Gracefully closes the BullMQ queue and its dedicated Redis connection.
 */
export const closeSignupEmailQueue = async (): Promise<void> => {
    if (signupEmailQueue) {
        await signupEmailQueue.close().catch(() => undefined);
        signupEmailQueue = null;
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
