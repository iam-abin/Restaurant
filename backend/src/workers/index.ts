import { closeOrderEmailWorker, startOrderEmailWorker } from './order-email.worker';
import { closeSignupEmailWorker, startSignupEmailWorker } from './signup-email.worker';
import { closeSupportEmailWorker, startSupportEmailWorker } from './support-email.worker';

export * from './order-email.worker';
export * from './signup-email.worker';
export * from './support-email.worker';

/**
 * Starts all BullMQ background email workers in the current process.
 */
export const startEmailWorkers = (): void => {
    startSignupEmailWorker();
    startSupportEmailWorker();
    startOrderEmailWorker();
};

/**
 * Gracefully stops all BullMQ background email workers and closes their Redis connections.
 */
export const closeEmailWorkers = async (): Promise<void> => {
    await Promise.all([
        closeSignupEmailWorker().catch(() => undefined),
        closeSupportEmailWorker().catch(() => undefined),
        closeOrderEmailWorker().catch(() => undefined),
    ]);
};
