import { ClientSession, DeleteResult } from 'mongoose';
import { singleton } from 'tsyringe';
import { ICartDocument, CartModel } from '../models';
import { BadRequestError } from '../../errors';
import { ICart, IFindCartItemsByRestaurant } from '../../types';

@singleton()
export class CartRepository {
    private readonly excludedFields: string[] = ['-createdAt', '-updatedAt', '-__v'];

    createCartItem = async (cartItemData: Omit<ICart, 'quantity'>): Promise<ICartDocument> => {
        try {
            const cartItem: ICartDocument = await CartModel.create(cartItemData);
            return cartItem;
        } catch (error: unknown) {
            const mongoErr = error as { code?: number };
            if (mongoErr?.code === 11000) {
                throw new BadRequestError('Item already exist in the cart');
            }
            throw error;
        }
    };

    findCartItem = async (
        userId: string,
        restaurantId: string,
        itemId: string,
    ): Promise<ICartDocument | null> => {
        return await CartModel.findOne({ userId, restaurantId, itemId })
            .select(this.excludedFields)
            .lean<ICartDocument | null>();
    };

    findOtherBranchCartItem = async (userId: string, restaurantId: string): Promise<ICartDocument | null> => {
        return await CartModel.findOne({
            userId,
            restaurantId: { $ne: restaurantId },
        })
            .select(['_id', 'restaurantId'])
            .lean<ICartDocument | null>();
    };

    findCartItemById = async (cartItemId: string): Promise<ICartDocument | null> => {
        return await CartModel.findById(cartItemId)
            .populate('userId')
            .populate('itemId')
            .lean<ICartDocument | null>();
    };

    findCartItemsByRestaurant = async ({
        userId,
        restaurantId,
        skip = 0,
        limit = 0,
        session,
    }: IFindCartItemsByRestaurant): Promise<ICartDocument[]> => {
        return await CartModel.find({ userId, restaurantId })
            .session(session!)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate('itemId', this.excludedFields) // Exclude from subdocument 'itemId'
            .select(this.excludedFields) // Exclude from main subdocument
            .lean<ICartDocument[]>();
    };

    updateCartItem = async (cartItemId: string, quantity: number): Promise<ICartDocument | null> => {
        return await CartModel.findByIdAndUpdate(cartItemId, { quantity }, { new: true }).select(
            this.excludedFields,
        );
    };

    deleteCartItemById = async (
        cartItemId: string,
        session?: ClientSession,
    ): Promise<DeleteResult | null> => {
        return await CartModel.findByIdAndDelete(cartItemId, { new: true, session });
    };

    deleteAllCartItems = async (userId: string, session?: ClientSession): Promise<DeleteResult> => {
        return await CartModel.deleteMany({ userId }, { session });
    };

    deleteCartItemsByRestaurant = async (
        userId: string,
        restaurantId: string,
        session?: ClientSession,
    ): Promise<DeleteResult> => {
        return await CartModel.deleteMany({ userId, restaurantId }, { session });
    };

    countCartItems = async (restaurantId: string, userId: string): Promise<number> => {
        return CartModel.countDocuments({ restaurantId, userId });
    };
}
