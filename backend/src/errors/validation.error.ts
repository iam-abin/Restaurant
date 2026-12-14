import { z } from 'zod';
import { CustomError } from './custom.error';
import { HTTP_STATUS_CODE } from '../constants';

export class RequestValidationError extends CustomError {
    statusCode = HTTP_STATUS_CODE.BAD_REQUEST;

    constructor(public errors: z.core.$ZodIssue[]) {
        super('Invalid request parameters');
        Object.setPrototypeOf(this, RequestValidationError.prototype);
    }

    serializeErrors() {
        return this.errors.map((issue) => {
            const field = issue.path.length > 0 ? issue.path.join('.') : undefined;
            return {
                success: false,
                message: issue.message,
                ...(field ? { field } : {}),
            };
        });
    }
}
