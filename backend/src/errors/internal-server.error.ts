import { HTTP_STATUS_CODE } from '../constants';
import { CustomError } from './custom.error';

export class InternalServerError extends CustomError {
    statusCode: number = HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR;

    constructor(message: string = 'Something went wrong. Please try again later.') {
        super(message);
        Object.setPrototypeOf(this, InternalServerError.prototype);
    }

    serializeErrors() {
        return [{ success: false, message: this.message }];
    }
}
