import { NextFunction, Request, Response } from 'express';
import { container } from 'tsyringe';
import { EventLogService } from '../services';
import { COMPANY_USER_ROLES, CompanyRole } from '../types';

export const createEventLoggerMiddleware = (eventLogService: EventLogService) => {
    return (req: Request, res: Response, next: NextFunction): void => {
        const method = req.method.toUpperCase();
        if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
            return next();
        }

        const routePath = req.originalUrl || req.url;
        let responseBody: unknown;

        if (typeof res.json === 'function') {
            const originalJson = res.json.bind(res);
            res.json = ((body: unknown) => {
                responseBody = body;
                return originalJson(body);
            }) as Response['json'];
        }

        res.on('finish', () => {
            const currentUser = req.currentUser;
            if (!currentUser) return;

            const isCompanyUser =
                currentUser.userType === 'company' ||
                COMPANY_USER_ROLES.includes(currentUser.role as CompanyRole);
            if (!isCompanyUser) return;

            void eventLogService.recordHttpAction({
                userId: currentUser.userId,
                userName: currentUser.userName || currentUser.userEmail || currentUser.role,
                userEmail: currentUser.userEmail,
                userRole: currentUser.role as CompanyRole,
                branchId: currentUser.branchId,
                method,
                path: routePath,
                statusCode: res.statusCode,
                outcome: res.statusCode < 400 ? 'success' : 'failure',
                body: req.body,
                routeParams: req.params,
                query: req.query,
                responseBody,
                ipAddress: req.ip,
                userAgent: req.get('user-agent'),
            });
        });

        next();
    };
};

const eventLogService = container.resolve(EventLogService);
export const eventLogger = createEventLoggerMiddleware(eventLogService);
