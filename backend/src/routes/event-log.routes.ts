import express, { Router } from 'express';
import { query } from 'express-validator';
import { container } from 'tsyringe';
import { PERMISSIONS } from '../constants';
import { EventLogController } from '../controllers';
import { auth, checkCurrentUser, rateLimiter, validateRequest } from '../middlewares';
import { COMPANY_USER_ROLES } from '../types';
import { paginationValidator } from '../utils';

const eventLogController = container.resolve(EventLogController);
const router: Router = express.Router();

const eventLogsQueryValidator = [
    ...paginationValidator,
    query('search').optional().isString().trim(),
    query('userId').optional().isMongoId().withMessage('userId must be a valid Mongo ID'),
    query('userRole')
        .optional()
        .isIn(COMPANY_USER_ROLES)
        .withMessage(`userRole must be one of ${COMPANY_USER_ROLES.join(', ')}`),
    query('actionType').optional().isString().trim(),
    query('resource').optional().isString().trim(),
    query('outcome')
        .optional()
        .isIn(['success', 'failure'])
        .withMessage('outcome must be success or failure'),
];

router.get(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.EVENT_LOG_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    eventLogsQueryValidator,
    validateRequest,
    eventLogController.getEventLogs,
);

export { router as eventLogRoutes };
