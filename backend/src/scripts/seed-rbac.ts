import 'reflect-metadata';
import { container } from 'tsyringe';
import { connectDb } from '../config/db.connection';
import { connectRedis, disconnectRedis } from '../config/redis';
import { RbacService } from '../services';

(async () => {
    try {
        await connectDb();
        await connectRedis();
        await container.resolve(RbacService).seedRolesAndPermissions();
        // eslint-disable-next-line no-console
        console.log(
            '✅ Roles, permissions, role_permissions, and user_permissions seeded/migrated successfully.',
        );
    } catch (error: unknown) {
        // eslint-disable-next-line no-console
        console.error('❌ Failed to seed RBAC collections:', error);
        process.exitCode = 1;
    } finally {
        await disconnectRedis().catch(() => undefined);
        process.exit(process.exitCode ?? 0);
    }
})();
