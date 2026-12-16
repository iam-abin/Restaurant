import mongoose from 'mongoose';
import { singleton } from 'tsyringe';
import { IOrderedItem } from '../../types';
import { OrderedItemModel, IOrderedItemDocument } from '../models';

@singleton()
export class OrderedItemRepository {
    createOrderedItem = async (
        orderedItemData: IOrderedItem[],
        session?: mongoose.ClientSession,
    ): Promise<IOrderedItemDocument[]> => {
        const orderedItems: IOrderedItemDocument[] = await OrderedItemModel.insertMany(orderedItemData, {
            session,
        });
        return orderedItems;
    };

    existsByOrderId = async (orderId: string, session?: mongoose.ClientSession): Promise<boolean> => {
        const query = OrderedItemModel.exists({ orderId });
        if (session) {
            query.session(session);
        }
        return Boolean(await query);
    };
}
