import 'reflect-metadata';
import { appConfig } from './config/app-config';
import { closeEmailWorkers, startEmailWorkers } from './workers';
import { winstonLogError, winstonLogInfo } from './utils';

const bootstrapWorkerProcess = (): void => {
    startEmailWorkers();
    winstonLogInfo(`BullMQ email worker process started (${appConfig.NODE_ENVIRONMENT})`);
};

bootstrapWorkerProcess();

['uncaughtException', 'unhandledRejection'].forEach((event) =>
    process.on(event, (err: unknown) => {
        const errorObj = err instanceof Error ? err : new Error(String(err));
        winstonLogError(errorObj, `Worker process fatal error (${event})`);
        process.exit(1);
    }),
);

let isShuttingDown = false;

/* eslint-disable no-console */
const shutdown = async (): Promise<void> => {
    if (isShuttingDown) return;
    isShuttingDown = true;

    console.log('🛑 Shutting down worker process...');
    await closeEmailWorkers().catch(() => undefined);
    console.log('✅ Worker shutdown complete');
    process.exit(0);
};
/* eslint-enable no-console */

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
