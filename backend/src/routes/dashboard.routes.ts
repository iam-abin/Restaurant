import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import { DashboardController } from '../controllers';
import { PERMISSIONS } from '../constants';
import { UserRole } from '../types';
import { adminReportQuerySchema } from '../validations';

const dashboardController = container.resolve(DashboardController);
const router: Router = express.Router();

router.get(
    '/restaurant',
    checkCurrentUser,
    auth(PERMISSIONS.DASHBOARD_BRANCH_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: adminReportQuerySchema }),
    dashboardController.getRestaurantDashboard,
);

router.get(
    '/admin/card',
    checkCurrentUser,
    auth(PERMISSIONS.DASHBOARD_ADMIN_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: adminReportQuerySchema }),
    dashboardController.getAdminDashboardCards,
);

router.get(
    '/admin/graph',
    checkCurrentUser,
    auth(PERMISSIONS.DASHBOARD_ADMIN_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: adminReportQuerySchema }),
    dashboardController.getAdminDashboardGraphs,
);

router.get(
    '/admin/report',
    checkCurrentUser,
    auth(PERMISSIONS.DASHBOARD_ADMIN_READ, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    validateRequest({ query: adminReportQuerySchema }),
    dashboardController.getAdminReport,
);

export { router as dashboardRoutes };
