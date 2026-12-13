import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import { DashboardController } from '../controllers';
import { UserRole } from '../types';
import { dashboardGraphRequestBodyValidator } from '../utils';

const dashboardController = container.resolve(DashboardController);
const router: Router = express.Router();

router.get(
    '/restaurant',
    checkCurrentUser,
    auth(UserRole.RESTAURANT),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    dashboardController.getRestaurantDashboard,
);

router.get(
    '/admin/card',
    checkCurrentUser,
    auth(UserRole.ADMIN),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    dashboardController.getAdminDashboardCards,
);
router.get(
    '/admin/graph',
    checkCurrentUser,
    auth(UserRole.ADMIN),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 100 }),
    dashboardGraphRequestBodyValidator,
    validateRequest,
    dashboardController.getAdminDashboardGraphs,
);

export { router as dashboardRoutes };
