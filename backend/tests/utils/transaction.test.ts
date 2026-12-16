import mongoose from 'mongoose';
import { executeTransaction } from '../../src/utils/transaction';

describe('executeTransaction', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('retries on TransientTransactionError and commits on subsequent attempt', async () => {
        const makeSession = () => ({
            startTransaction: jest.fn(),
            commitTransaction: jest.fn().mockResolvedValue(undefined),
            abortTransaction: jest.fn().mockResolvedValue(undefined),
            endSession: jest.fn().mockResolvedValue(undefined),
        });
        const s1 = makeSession();
        const s2 = makeSession();
        jest.spyOn(mongoose, 'startSession')
            .mockResolvedValueOnce(s1 as never)
            .mockResolvedValueOnce(s2 as never);

        const conflictErr = Object.assign(new Error('WriteConflict'), {
            code: 112,
            codeName: 'WriteConflict',
            errorLabels: ['TransientTransactionError'],
        });

        let calls = 0;
        const result = await executeTransaction(async () => {
            calls += 1;
            if (calls === 1) throw conflictErr;
            return 'ok';
        });

        expect(result).toBe('ok');
        expect(calls).toBe(2);
        expect(s1.abortTransaction).toHaveBeenCalledTimes(1);
        expect(s2.commitTransaction).toHaveBeenCalledTimes(1);
    });

    test('falls back to non-transactional execution on standalone MongoDB error', async () => {
        const standaloneErr = Object.assign(
            new Error('Transaction numbers are only allowed on a replica set member or mongos'),
            { code: 20, codeName: 'IllegalOperation' },
        );
        const s1 = {
            startTransaction: jest.fn(() => {
                throw standaloneErr;
            }),
            commitTransaction: jest.fn(),
            abortTransaction: jest.fn(),
            endSession: jest.fn().mockResolvedValue(undefined),
        };
        jest.spyOn(mongoose, 'startSession').mockResolvedValueOnce(s1 as never);

        const action = jest.fn(async (session) => {
            expect(session).toBeUndefined();
            return 'fallback-ok';
        });

        const result = await executeTransaction(action);
        expect(result).toBe('fallback-ok');
        expect(action).toHaveBeenCalledTimes(1);
    });
});
