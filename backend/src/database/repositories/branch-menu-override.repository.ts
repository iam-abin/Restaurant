import { Types } from 'mongoose';
import { singleton } from 'tsyringe';
import { BranchMenuOverrideModel, IBranchMenuOverrideDocument } from '../models';

@singleton()
export class BranchMenuOverrideRepository {
    findByRestaurantAndMenuIds = async (
        restaurantId: string,
        menuItemIds: string[],
    ): Promise<IBranchMenuOverrideDocument[]> => {
        if (!Types.ObjectId.isValid(restaurantId) || menuItemIds.length === 0) return [];
        const validIds = menuItemIds.filter((id) => Types.ObjectId.isValid(id));
        if (validIds.length === 0) return [];
        return BranchMenuOverrideModel.find({
            restaurantId,
            menuItemId: { $in: validIds },
        }).lean<IBranchMenuOverrideDocument[]>();
    };

    findOneByRestaurantAndMenu = async (
        restaurantId: string,
        menuItemId: string,
    ): Promise<IBranchMenuOverrideDocument | null> => {
        if (!Types.ObjectId.isValid(restaurantId) || !Types.ObjectId.isValid(menuItemId)) return null;
        return BranchMenuOverrideModel.findOne({
            restaurantId,
            menuItemId,
        }).lean<IBranchMenuOverrideDocument | null>();
    };

    findByMenuItemId = async (menuItemId: string): Promise<IBranchMenuOverrideDocument[]> => {
        if (!Types.ObjectId.isValid(menuItemId)) return [];
        return BranchMenuOverrideModel.find({ menuItemId }).lean<IBranchMenuOverrideDocument[]>();
    };

    upsertOverride = async (options: {
        restaurantId: string;
        menuItemId: string;
        isClosed: boolean;
        updatedBy?: string;
    }): Promise<IBranchMenuOverrideDocument> => {
        const doc = await BranchMenuOverrideModel.findOneAndUpdate(
            { restaurantId: options.restaurantId, menuItemId: options.menuItemId },
            {
                $set: {
                    isClosed: options.isClosed,
                    ...(options.updatedBy ? { updatedBy: options.updatedBy } : {}),
                },
            },
            { upsert: true, new: true },
        );
        return doc;
    };
}
