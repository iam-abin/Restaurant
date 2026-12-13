import 'reflect-metadata';
import { container } from 'tsyringe';
import { appConfig } from './config/app-config';
import { app } from './app';
import { connectDb } from './config/db.connection';
import { connectRedis, disconnectRedis } from './config/redis';
import { RbacService } from './services';
import { winstonLogError } from './utils';

const PORT: number = appConfig.PORT;
(async () => {
    await connectDb();
    await connectRedis();
    await container.resolve(RbacService).seedRolesAndPermissions();
    app.listen(PORT, (): void => {
        // eslint-disable-next-line no-console
        console.log(`Server is listening on port ${PORT}...🚀. Access by using ${appConfig.SERVER_URL}`);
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
    await disconnectRedis().catch(() => undefined);
    console.log('✅ Shutdown complete');
    process.exit(0);
};
/* eslint-enable no-console */

// Capture termination signals
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
