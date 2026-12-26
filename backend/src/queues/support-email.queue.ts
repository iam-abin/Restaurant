import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { createBullMqConnection } from '../config/redis';
import {
    REDIS_QUEUE_PREFIX,
    SUPPORT_ACKNOWLEDGEMENT_EMAIL_JOB,
    SUPPORT_EMAIL_QUEUE_NAME,
    SUPPORT_REPLY_EMAIL_JOB,
} from '../constants';
import { NodeEnvironment, SupportRequestStatus, SupportRequestType } from '../types';
import { checkNodeEnvironment, winstonLogError } from '../utils';

export interface ISupportAcknowledgementEmailJobData {
    kind: 'acknowledgement';
    toEmail: string;
    name: string;
    referenceNumber: string;
    type: SupportRequestType;
    subject: string;
}

export interface ISupportReplyEmailJobData {
    kind: 'reply';
    toEmail: string;
    name: string;
    referenceNumber: string;
    originalSubject: string;
    status: SupportRequestStatus;
    replyMessage: string;
}

export type SupportEmailJobData = ISupportAcknowledgementEmailJobData | ISupportReplyEmailJobData;

let queueConnection: Redis | null = null;
let supportEmailQueue: Queue<SupportEmailJobData> | null = null;

/**
 * Returns (and lazily initializes) the BullMQ Queue for Contact Us and Support Ticket emails.
 */
export const getSupportEmailQueue = (): Queue<SupportEmailJobData> => {
    if (supportEmailQueue) return supportEmailQueue;

    queueConnection = createBullMqConnection({ enableOfflineQueue: false });
    supportEmailQueue = new Queue<SupportEmailJobData>(SUPPORT_EMAIL_QUEUE_NAME, {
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

    supportEmailQueue.on('error', (error: Error): void => {
        winstonLogError(error, 'Support email queue error');
    });

    return supportEmailQueue;
};

/**
 * Enqueues a Contact Us or Support Ticket email job on BullMQ.
 * Fails open (logs without throwing) so request creation/reply is not blocked if Redis is temporarily unavailable.
 */
export const enqueueSupportEmail = async (
    payload: SupportEmailJobData,
    queueOverride?: Pick<Queue<SupportEmailJobData>, 'add'>,
): Promise<boolean> => {
    if (!queueOverride && checkNodeEnvironment(NodeEnvironment.TEST)) {
        return false;
    }

    try {
        const queue = queueOverride ?? getSupportEmailQueue();

        if (!queueOverride && queueConnection) {
            if (queueConnection.status === 'wait') {
                await queueConnection.connect();
            }
            if (queueConnection.status !== 'ready') {
                winstonLogError(
                    new Error(`Redis queue connection not ready (status=${queueConnection.status})`),
                    `Skipped enqueueing support email (${payload.kind}) for ref=${payload.referenceNumber}`,
                );
                return false;
            }
        }

        const jobName =
            payload.kind === 'acknowledgement' ? SUPPORT_ACKNOWLEDGEMENT_EMAIL_JOB : SUPPORT_REPLY_EMAIL_JOB;

        // Deduplicate initial acknowledgement per reference number, while allowing multiple admin replies.
        const jobOptions =
            payload.kind === 'acknowledgement'
                ? { jobId: `support-ack-${payload.referenceNumber}` }
                : undefined;

        await queue.add(jobName, payload, jobOptions);
        return true;
    } catch (error: unknown) {
        const err = error instanceof Error ? error : new Error(String(error));
        winstonLogError(
            err,
            `Failed to enqueue support email (${payload.kind}) for email=${payload.toEmail} ref=${payload.referenceNumber}`,
        );
        return false;
    }
};

/**
 * Gracefully closes the BullMQ support email queue and its dedicated Redis connection.
 */
export const closeSupportEmailQueue = async (): Promise<void> => {
    if (supportEmailQueue) {
        await supportEmailQueue.close().catch(() => undefined);
        supportEmailQueue = null;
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
