import { ClientSession } from 'mongoose';
import { singleton } from 'tsyringe';
import { OTP_EXPIRY_MILLISECONDS } from '../../constants';
import { IOtpTokenDocument, OtpTokenModel } from '../models';
import { IOtpToken } from '../../types';

@singleton()
export class OtpTokenRepository {
    create = async (otpData: Partial<IOtpToken>, session?: ClientSession): Promise<IOtpTokenDocument> => {
        const unsetFields: Record<string, string> = {};
        if (otpData.otp) unsetFields.resetToken = '';
        if (otpData.resetToken) unsetFields.otp = '';

        // Here we are performing upsert
        return await OtpTokenModel.findOneAndUpdate(
            { userId: otpData.userId },
            {
                $set: {
                    ...otpData,
                    createdAt: new Date(),
                    expiresAt: new Date(Date.now() + OTP_EXPIRY_MILLISECONDS),
                },
                ...(Object.keys(unsetFields).length > 0 ? { $unset: unsetFields } : {}),
            },
            {
                new: true,
                session,
                upsert: true,
            },
        );
    };

    findByUserId = async (userId: string, session?: ClientSession): Promise<IOtpTokenDocument | null> => {
        return await OtpTokenModel.findOne({ userId }).session(session!).lean();
    };

    findByResetToken = async (resetToken: string): Promise<IOtpTokenDocument | null> => {
        return await OtpTokenModel.findOne({ resetToken }).lean();
    };

    consumeByResetToken = async (
        resetToken: string,
        session?: ClientSession,
    ): Promise<IOtpTokenDocument | null> => {
        return await OtpTokenModel.findOneAndDelete(
            { resetToken },
            { returnDocument: 'before', session },
        ).lean();
    };

    deleteById = async (id: string, session?: ClientSession): Promise<IOtpTokenDocument | null> => {
        return await OtpTokenModel.findByIdAndDelete(id, { returnDocument: 'before', session });
    };
}
