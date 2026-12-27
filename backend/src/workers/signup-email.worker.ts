import { Job, Worker } from 'bullmq';
import Redis from 'ioredis';
import { createBullMqConnection } from '../config/redis';
import { REDIS_QUEUE_PREFIX, SIGNUP_EMAIL_QUEUE_NAME } from '../constants';
import { ISignupSuccessEmailJobData } from '../queues';
import { getSignupSuccessEmailTemplate } from '../templates/signup-success-email';
import { NodeEnvironment } from '../types';
import { checkNodeEnvironment, sendEmail, winstonLogError, winstonLogInfo } from '../utils';

let workerConnection: Redis | null = null;
let signupEmailWorker: Worker<ISignupSuccessEmailJobData> | null = null;

/**
 * Processes a single BullMQ signup-success email job.
 */
export const processSignupSuccessEmailJob = async (
    job: Pick<Job<ISignupSuccessEmailJobData>, 'id' | 'data'>,
): Promise<void> => {
    const { email, name, authProvider } = job.data;
    if (!email) {
        throw new Error(`Missing recipient email for signup email job id=${job.id ?? 'unknown'}`);
    }

    const template = getSignupSuccessEmailTemplate(name);
    await sendEmail(email, template);
    winstonLogInfo(`Sent ${authProvider} signup-success email to=${email} (jobId=${job.id ?? 'unknown'})`);
};

/**
 * Starts the BullMQ Worker that processes signup-success emails in the background.
 */
export const startSignupEmailWorker = (): Worker<ISignupSuccessEmailJobData> | null => {
    if (checkNodeEnvironment(NodeEnvironment.TEST)) {
        return null;
    }
    if (signupEmailWorker) {
        return signupEmailWorker;
    }

    workerConnection = createBullMqConnection({ enableOfflineQueue: true });
    signupEmailWorker = new Worker<ISignupSuccessEmailJobData>(
        SIGNUP_EMAIL_QUEUE_NAME,
        async (job) => {
            await processSignupSuccessEmailJob(job);
        },
        {
            connection: workerConnection,
            prefix: REDIS_QUEUE_PREFIX,
            concurrency: 5,
        },
    );

    signupEmailWorker.on('ready', (): void => {
        winstonLogInfo(`BullMQ worker listening on queue "${SIGNUP_EMAIL_QUEUE_NAME}"`);
    });

    signupEmailWorker.on('failed', (job, error: Error): void => {
        winstonLogError(
            error,
            `Signup email job failed id=${job?.id ?? 'unknown'} email=${job?.data?.email ?? 'unknown'}`,
        );
    });

    signupEmailWorker.on('error', (error: Error): void => {
        winstonLogError(error, 'Signup email worker error');
    });

    return signupEmailWorker;
};

/**
 * Gracefully stops the BullMQ signup-success email worker and closes its Redis connection.
 */
export const closeSignupEmailWorker = async (): Promise<void> => {
    if (signupEmailWorker) {
        await signupEmailWorker.close().catch(() => undefined);
        signupEmailWorker = null;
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
