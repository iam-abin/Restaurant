import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import { DashboardController } from '../controllers';
import { PERMISSIONS } from '../constants';
import { dashboardGraphRequestBodyValidator } from '../utils';

const dashboardController = container.resolve(DashboardController);
const router: Router = express.Router();

router.get(
    '/restaurant',
    checkCurrentUser,
    auth(PERMISSIONS.DASHBOARD_BRANCH_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    dashboardController.getRestaurantDashboard,
);

router.get(
    '/admin/card',
    checkCurrentUser,
    auth(PERMISSIONS.DASHBOARD_ADMIN_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    dashboardController.getAdminDashboardCards,
);
router.get(
    '/admin/graph',
    checkCurrentUser,
    auth(PERMISSIONS.DASHBOARD_ADMIN_READ),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    dashboardGraphRequestBodyValidator,
    validateRequest,
    dashboardController.getAdminDashboardGraphs,
);

export { router as dashboardRoutes };
