import 'reflect-metadata';
import { container } from 'tsyringe';
import { appConfig } from './config/app-config';
import { app } from './app';
import { connectDb } from './config/db.connection';
import { connectRedis, disconnectRedis } from './config/redis';
import { closeOrderEmailQueue, closeSignupEmailQueue, closeSupportEmailQueue } from './queues';
import {
    closeOrderEmailWorker,
    closeSignupEmailWorker,
    closeSupportEmailWorker,
    startOrderEmailWorker,
    startSignupEmailWorker,
    startSupportEmailWorker,
} from './workers';
import { EventLogRepository } from './database/repositories';
import { RbacService } from './services';
import { winstonLogError, winstonLogInfo } from './utils';

const PORT: number = appConfig.PORT;
(async () => {
    await connectDb();
    await connectRedis();
    startSignupEmailWorker();
    startSupportEmailWorker();
    startOrderEmailWorker();
    await container.resolve(RbacService).seedRolesAndPermissions();
    await container.resolve(EventLogRepository).ensureCollection();
    app.listen(PORT, (): void => {
        winstonLogInfo(`Server listening on port ${PORT} (${appConfig.SERVER_URL})`);
    });
})();

['uncaughtException', 'unhandledRejection'].forEach((event) =>
    process.on(event, (err) => {
        winstonLogError(new Error(`something bad happened : ${event}, msg: ${err.stack || err}`));
        process.exit(1);
    }),
);

// Handle Graceful shutdown
/* eslint-disable no-console */
const shutdown = async () => {
    console.log('🛑 Shutting down server...');
    await closeSignupEmailWorker().catch(() => undefined);
    await closeSupportEmailWorker().catch(() => undefined);
    await closeOrderEmailWorker().catch(() => undefined);
    await closeSignupEmailQueue().catch(() => undefined);
    await closeSupportEmailQueue().catch(() => undefined);
    await closeOrderEmailQueue().catch(() => undefined);
    await disconnectRedis().catch(() => undefined);
    console.log('✅ Shutdown complete');
    process.exit(0);
};
/* eslint-enable no-console */

// Capture termination signals
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
