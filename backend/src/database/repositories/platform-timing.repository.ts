import { singleton } from 'tsyringe';
import { IDayTiming } from '../../types';
import { IPlatformTimingDocument, PlatformTimingModel } from '../models';

@singleton()
export class PlatformTimingRepository {
    getDefaultTiming = async (): Promise<IPlatformTimingDocument | null> => {
        return await PlatformTimingModel.findOne({ key: 'default' }).lean<IPlatformTimingDocument | null>();
    };

    upsertDefaultTiming = async (
        weeklyTiming: IDayTiming[],
        updatedBy: string,
    ): Promise<IPlatformTimingDocument> => {
        return await PlatformTimingModel.findOneAndUpdate(
            { key: 'default' },
            {
                $set: {
                    key: 'default',
                    weeklyTiming,
                    updatedBy,
                },
            },
            { new: true, upsert: true, setDefaultsOnInsert: true },
        ).lean<IPlatformTimingDocument>();
    };
}
