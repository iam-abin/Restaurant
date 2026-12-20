import mongoose from 'mongoose';
import { MAX_TRANSACTION_RETRIES } from '../constants';

const isStandaloneTransactionError = (error: unknown): boolean => {
    if (!error || typeof error !== 'object') return false;
    const err = error as { code?: number; codeName?: string; message?: string };
    return (
        err.code === 20 ||
        err.codeName === 'IllegalOperation' ||
        Boolean(
            err.message?.includes('Transaction numbers are only allowed on a replica set member or mongos'),
        )
    );
};

const isTransientTransactionError = (error: unknown): boolean => {
    if (!error || typeof error !== 'object') return false;
    const err = error as {
        code?: number;
        codeName?: string;
        hasErrorLabel?: (label: string) => boolean;
        errorLabels?: string[];
    };
    if (typeof err.hasErrorLabel === 'function' && err.hasErrorLabel('TransientTransactionError')) {
        return true;
    }
    if (Array.isArray(err.errorLabels) && err.errorLabels.includes('TransientTransactionError')) {
        return true;
    }
    return err.code === 112 || err.codeName === 'WriteConflict';
};

/**
 * Runs transactional logic with automatic retry on transient WriteConflict errors,
 * and falls back cleanly when connected to a standalone MongoDB instance without a replica set.
 */
export const executeTransaction = async <T>(
    action: (session: mongoose.ClientSession) => Promise<T>,
): Promise<T> => {
    for (let attempt = 1; attempt <= MAX_TRANSACTION_RETRIES; attempt++) {
        const session = await mongoose.startSession();
        let transactionStarted = false;
        try {
            session.startTransaction();
            transactionStarted = true;
            const result: T = await action(session);
            await session.commitTransaction();
            return result;
        } catch (error: unknown) {
            if (transactionStarted) {
                await session.abortTransaction().catch(() => undefined);
            }

            if (isStandaloneTransactionError(error)) {
                await session.endSession().catch(() => undefined);
                return await action(undefined as unknown as mongoose.ClientSession);
            }

            if (isTransientTransactionError(error) && attempt < MAX_TRANSACTION_RETRIES) {
                continue;
            }

            throw error;
        } finally {
            await session.endSession().catch(() => undefined);
        }
    }

    throw new Error('Transaction exceeded maximum retry attempts');
};
