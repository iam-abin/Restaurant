import { NextFunction, Request, Response } from 'express';
import { CustomError, ForbiddenError, NotAuthorizedError } from '../errors';
import { winstonLogError } from '../utils';
import { TokenType } from '../types';
import { HTTP_STATUS_CODE } from '../constants';

export const errorHandler = (err: Error, req: Request, res: Response, next: NextFunction): void => {
    winstonLogError(err, `${req.method} ${req.originalUrl}`);

    // Handle deliberate application/domain errors
    if (err instanceof CustomError) {
        if (err instanceof NotAuthorizedError) {
            res.clearCookie(TokenType.JwtAccessToken);
        }

        if (err instanceof ForbiddenError) {
            res.clearCookie(TokenType.JwtAccessToken);
            res.clearCookie(TokenType.JwtRefreshToken);
        }

        res.status(err.statusCode).send({ errors: err.serializeErrors() });
        return;
    }

    // Never expose raw internal/infrastructure errors (DB, SMTP, third-party SDK) to the client
    res.status(HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR).send({
        errors: [
            {
                success: false,
                message: 'Something went wrong. Please try again later.',
            },
        ],
    });
};
