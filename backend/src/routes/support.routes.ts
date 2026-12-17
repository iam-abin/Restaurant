import express, { NextFunction, Request, Response, Router } from 'express';
import { container } from 'tsyringe';
import { PERMISSIONS } from '../constants';
import { SupportController } from '../controllers';
import { ForbiddenError, NotAuthorizedError } from '../errors';
import {
    auth,
    checkCurrentUser,
    emailOperationRateLimiter,
    rateLimiter,
    validateRequest,
} from '../middlewares';
import { UserRole } from '../types';
import {
    adminListSupportQuerySchema,
    createContactUsSchema,
    createSupportTicketSchema,
    customerTicketsQuerySchema,
    mongoIdParamsSchema,
    updateSupportStatusSchema,
} from '../validations';

const supportController = container.resolve(SupportController);
const router: Router = express.Router();

const requireCustomer = (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.currentUser) {
        throw new NotAuthorizedError('Cannot access protected route');
    }
    if (req.currentUser.role !== UserRole.USER) {
        throw new ForbiddenError('Only customers can access support tickets');
    }
    next();
};

// Public Contact Us endpoint (checks optional session to prevent logged-in customers from bypassing Raise Ticket)
router.post(
    '/contact',
    checkCurrentUser,
    ...emailOperationRateLimiter({ actionLabel: 'contact requests' }),
    validateRequest({ body: createContactUsSchema }),
    supportController.submitContactUs,
);

// Logged-in Customer Raise Ticket endpoints (strictly max 3 ticket raises per 10 minutes)
router.post(
    '/tickets',
    checkCurrentUser,
    requireCustomer,
    rateLimiter({ windowMs: 10 * 60 * 1000, limit: 3 }),
    validateRequest({ body: createSupportTicketSchema }),
    supportController.raiseTicket,
);

router.get(
    '/tickets/my',
    checkCurrentUser,
    requireCustomer,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ query: customerTicketsQuerySchema }),
    supportController.getMyTickets,
);

// Super Admin Contact Us & Customer Ticket management endpoints
router.get(
    '/admin',
    checkCurrentUser,
    auth(PERMISSIONS.SUPPORT_READ, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ query: adminListSupportQuerySchema }),
    supportController.getAdminSupportRequests,
);

router.patch(
    '/admin/:id',
    checkCurrentUser,
    auth(PERMISSIONS.SUPPORT_UPDATE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ params: mongoIdParamsSchema('id'), body: updateSupportStatusSchema }),
    supportController.updateAdminSupportStatus,
);

export { router as supportRoutes };
