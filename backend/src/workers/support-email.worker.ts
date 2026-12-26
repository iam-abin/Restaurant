import { Job, Worker } from 'bullmq';
import Redis from 'ioredis';
import { createBullMqConnection } from '../config/redis';
import { REDIS_QUEUE_PREFIX, SUPPORT_EMAIL_QUEUE_NAME } from '../constants';
import { SupportEmailJobData } from '../queues';
import {
    getSupportAcknowledgementEmailTemplate,
    getSupportReplyEmailTemplate,
} from '../templates/support-email';
import { NodeEnvironment } from '../types';
import { checkNodeEnvironment, sendEmail, winstonLogError, winstonLogInfo } from '../utils';

let workerConnection: Redis | null = null;
let supportEmailWorker: Worker<SupportEmailJobData> | null = null;

/**
 * Processes a single BullMQ Contact Us / Support Ticket email job.
 */
export const processSupportEmailJob = async (
    job: Pick<Job<SupportEmailJobData>, 'id' | 'data'>,
): Promise<void> => {
    const data = job.data;
    if (!data.toEmail) {
        throw new Error(`Missing recipient email for support email job id=${job.id ?? 'unknown'}`);
    }

    const template =
        data.kind === 'acknowledgement'
            ? getSupportAcknowledgementEmailTemplate({
                  name: data.name,
                  referenceNumber: data.referenceNumber,
                  type: data.type,
                  subject: data.subject,
              })
            : getSupportReplyEmailTemplate({
                  name: data.name,
                  referenceNumber: data.referenceNumber,
                  originalSubject: data.originalSubject,
                  status: data.status,
                  replyMessage: data.replyMessage,
              });

    await sendEmail(data.toEmail, template);
    winstonLogInfo(
        `Sent support ${data.kind} email ref=${data.referenceNumber} to=${data.toEmail} (jobId=${job.id ?? 'unknown'})`,
    );
};

/**
 * Starts the BullMQ Worker that processes Contact Us and Support Ticket emails in the background.
 */
export const startSupportEmailWorker = (): Worker<SupportEmailJobData> | null => {
    if (checkNodeEnvironment(NodeEnvironment.TEST)) {
        return null;
    }
    if (supportEmailWorker) {
        return supportEmailWorker;
    }

    workerConnection = createBullMqConnection({ enableOfflineQueue: true });
    supportEmailWorker = new Worker<SupportEmailJobData>(
        SUPPORT_EMAIL_QUEUE_NAME,
        async (job) => {
            await processSupportEmailJob(job);
        },
        {
            connection: workerConnection,
            prefix: REDIS_QUEUE_PREFIX,
            concurrency: 5,
        },
    );

    supportEmailWorker.on('ready', (): void => {
        winstonLogInfo(`BullMQ worker listening on queue "${SUPPORT_EMAIL_QUEUE_NAME}"`);
    });

    supportEmailWorker.on('failed', (job, error: Error): void => {
        winstonLogError(
            error,
            `Support email job failed id=${job?.id ?? 'unknown'} ref=${job?.data?.referenceNumber ?? 'unknown'} email=${job?.data?.toEmail ?? 'unknown'}`,
        );
    });

    supportEmailWorker.on('error', (error: Error): void => {
        winstonLogError(error, 'Support email worker error');
    });

    return supportEmailWorker;
};

/**
 * Gracefully stops the BullMQ support email worker and closes its Redis connection.
 */
export const closeSupportEmailWorker = async (): Promise<void> => {
    if (supportEmailWorker) {
        await supportEmailWorker.close().catch(() => undefined);
        supportEmailWorker = null;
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
