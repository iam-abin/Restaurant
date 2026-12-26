import { closeOrderEmailWorker, startOrderEmailWorker } from './orderEmail.worker';
import { closeSignupEmailWorker, startSignupEmailWorker } from './signupEmail.worker';
import { closeSupportEmailWorker, startSupportEmailWorker } from './supportEmail.worker';

export * from './orderEmail.worker';
export * from './signupEmail.worker';
export * from './supportEmail.worker';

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
