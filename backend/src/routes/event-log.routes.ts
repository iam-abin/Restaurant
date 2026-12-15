import express, { Router } from 'express';
import { container } from 'tsyringe';
import { PERMISSIONS } from '../constants';
import { EventLogController } from '../controllers';
import { auth, checkCurrentUser, rateLimiter, validateRequest } from '../middlewares';
import { UserRole } from '../types';
import { eventLogsQuerySchema } from '../validations';

const eventLogController = container.resolve(EventLogController);
const router: Router = express.Router();

router.get(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.EVENT_LOG_READ, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ query: eventLogsQuerySchema }),
    eventLogController.getEventLogs,
);

export { router as eventLogRoutes };
