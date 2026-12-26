import * as orderEmailWorker from '../../src/workers/order-email.worker';
import * as signupEmailWorker from '../../src/workers/signup-email.worker';
import * as supportEmailWorker from '../../src/workers/support-email.worker';
import { closeEmailWorkers, startEmailWorkers } from '../../src/workers';

describe('Email workers lifecycle helpers', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('startEmailWorkers starts signup, support, and order email workers', () => {
        const signupSpy = jest.spyOn(signupEmailWorker, 'startSignupEmailWorker').mockReturnValue(null);
        const supportSpy = jest.spyOn(supportEmailWorker, 'startSupportEmailWorker').mockReturnValue(null);
        const orderSpy = jest.spyOn(orderEmailWorker, 'startOrderEmailWorker').mockReturnValue(null);

        startEmailWorkers();

        expect(signupSpy).toHaveBeenCalledTimes(1);
        expect(supportSpy).toHaveBeenCalledTimes(1);
        expect(orderSpy).toHaveBeenCalledTimes(1);
    });

    test('closeEmailWorkers closes all workers without throwing if one rejects', async () => {
        const signupSpy = jest
            .spyOn(signupEmailWorker, 'closeSignupEmailWorker')
            .mockResolvedValue(undefined);
        const supportSpy = jest
            .spyOn(supportEmailWorker, 'closeSupportEmailWorker')
            .mockRejectedValue(new Error('already closed'));
        const orderSpy = jest.spyOn(orderEmailWorker, 'closeOrderEmailWorker').mockResolvedValue(undefined);

        await expect(closeEmailWorkers()).resolves.toBeUndefined();

        expect(signupSpy).toHaveBeenCalledTimes(1);
        expect(supportSpy).toHaveBeenCalledTimes(1);
        expect(orderSpy).toHaveBeenCalledTimes(1);
    });
});
