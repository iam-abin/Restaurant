import { HTTP_STATUS_CODE } from '../constants';
import { CustomError } from './custom.error';

export class ConflictError extends CustomError {
    statusCode: number = HTTP_STATUS_CODE.CONFLICT;

    constructor(public message: string) {
        super(message);
        Object.setPrototypeOf(this, ConflictError.prototype);
    }

    serializeErrors() {
        return [{ success: false, message: this.message }];
    }
}
