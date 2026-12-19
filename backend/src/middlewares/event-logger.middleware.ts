import { NextFunction, Request, Response } from 'express';
import { container } from 'tsyringe';
import { appConfig } from '../config/app-config';
import { EventLogService } from '../services';
import { COMPANY_USER_ROLES, CompanyRole } from '../types';

const CONTROLLER_LOGGED_ON_SUCCESS_PATTERNS: Array<{ method: string; pattern: RegExp }> = [
    { method: 'POST', pattern: /^\/auth\/logout-all$/ },
    { method: 'POST', pattern: /^\/auth\/admin\/sessions\/[^/]+\/logout-all$/ },
    { method: 'DELETE', pattern: /^\/auth\/admin\/sessions\/[^/]+\/[^/]+$/ },
    { method: 'POST', pattern: /^\/auth\/admin\/impersonate\/[^/]+$/ },
    { method: 'POST', pattern: /^\/auth\/impersonation\/stop$/ },
    { method: 'PATCH', pattern: /^\/support\/admin\/[^/]+$/ },
];

const isControllerHandledSuccess = (method: string, routePath: string, statusCode: number): boolean => {
    if (statusCode >= 400) return false;
    const cleanPath =
        (routePath.split('?')[0] || '').replace(new RegExp(`^${appConfig.API_PREFIX}`), '') || '/';
    return CONTROLLER_LOGGED_ON_SUCCESS_PATTERNS.some(
        (rule) => rule.method === method && rule.pattern.test(cleanPath),
    );
};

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

            if (isControllerHandledSuccess(method, routePath, res.statusCode)) {
                return;
            }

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
                impersonatedBy: currentUser.impersonatedBy,
            });
        });

        next();
    };
};

const eventLogService = container.resolve(EventLogService);
export const eventLogger = createEventLoggerMiddleware(eventLogService);
