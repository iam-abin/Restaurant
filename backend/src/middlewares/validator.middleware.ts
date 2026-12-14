import { NextFunction, Request, RequestHandler, Response } from 'express';
import { z } from 'zod';
import { RequestValidationError } from '../errors';

export interface RequestValidationSchemas {
    params?: z.ZodType;
    query?: z.ZodType;
    body?: z.ZodType;
}

/**
 * Validates `req.params`, `req.query`, and `req.body` against Zod schemas,
 * strips/transforms validated outputs cleanly, and throws `RequestValidationError` on failure.
 */
export const validateRequest = (schemas: RequestValidationSchemas): RequestHandler => {
    return (req: Request, _res: Response, next: NextFunction): void => {
        const issues: z.core.$ZodIssue[] = [];

        if (schemas.params) {
            const parsed = schemas.params.safeParse(req.params);
            if (!parsed.success) {
                issues.push(...parsed.error.issues);
            } else {
                req.params = parsed.data as Request['params'];
            }
        }

        if (schemas.query) {
            const parsed = schemas.query.safeParse(req.query);
            if (!parsed.success) {
                issues.push(...parsed.error.issues);
            } else {
                req.query = parsed.data as Request['query'];
            }
        }

        if (schemas.body) {
            const parsed = schemas.body.safeParse(req.body ?? {});
            if (!parsed.success) {
                issues.push(...parsed.error.issues);
            } else {
                req.body = parsed.data;
            }
        }

        if (issues.length > 0) {
            throw new RequestValidationError(issues);
        }

        next();
    };
};
