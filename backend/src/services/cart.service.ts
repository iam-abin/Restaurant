import { autoInjectable } from 'tsyringe';
import { GetCartItemsByRestaurantIdParams, ICart, ICartItemsData, ICartSummary } from '../types';
import {
    BranchMenuOverrideRepository,
    CartRepository,
    MenuRepository,
    RestaurantRepository,
} from '../database/repositories';
import { ICartDocument, IMenuDocument, IUserDocument } from '../database/models';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors';
import { getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import { FeatureSettingsService } from './feature-settings.service';

const calculateCartSummary = (cartItems: ICartDocument[]): ICartSummary => {
    const totalsInPaise = cartItems.reduce(
        (acc, cartItem) => {
            const menuItem = cartItem.itemId as IMenuDocument | null;
            if (!menuItem) return acc;

            const mrp = Number.isFinite(menuItem.price) && menuItem.price > 0 ? menuItem.price : 0;
            const rawEffective =
                menuItem.salePrice !== undefined && menuItem.salePrice !== null ? menuItem.salePrice : mrp;
            const effective = Number.isFinite(rawEffective) && rawEffective > 0 ? rawEffective : 0;

            acc.mrpPaise += Math.round(mrp * 100) * cartItem.quantity;
            acc.payablePaise += Math.round(effective * 100) * cartItem.quantity;
            acc.totalQuantity += cartItem.quantity;
            return acc;
        },
        { mrpPaise: 0, payablePaise: 0, totalQuantity: 0 },
    );

    return {
        mrpTotal: Number((totalsInPaise.mrpPaise / 100).toFixed(2)),
        payableTotal: Number((totalsInPaise.payablePaise / 100).toFixed(2)),
        totalQuantity: totalsInPaise.totalQuantity,
    };
};

@autoInjectable()
export class CartService {
    constructor(
        private readonly cartRepository: CartRepository,
        private readonly menuRepository: MenuRepository,
        private readonly branchMenuOverrideRepository: BranchMenuOverrideRepository,
        private readonly featureSettingsService?: FeatureSettingsService,
        private readonly restaurantRepository?: RestaurantRepository,
    ) {}

    public createCartItem = async (
        userId: string,
        cartData: Pick<ICart, 'itemId' | 'restaurantId'>,
    ): Promise<ICartDocument> => {
        const { itemId, restaurantId } = cartData;
        if (this.restaurantRepository) {
            const branch = await this.restaurantRepository.findRestaurantById(restaurantId);
            if (!branch) throw new NotFoundError('Branch not found');
            if (branch.isBlocked) {
                throw new BadRequestError('This branch is currently unavailable');
            }
        }
        if (this.featureSettingsService) {
            const branchFeatureConfig =
                await this.featureSettingsService.getEffectiveBranchFeaturesForCustomer(restaurantId);
            if (!branchFeatureConfig.effectiveFeatures.cartEnabled) {
                throw new BadRequestError('Cart & ordering is currently disabled for this branch');
            }
        }
        const menuItem: IMenuDocument | null = await this.menuRepository.findMenuItemById(itemId);
        if (!menuItem) throw new NotFoundError('MenuItem not found');
        if (!menuItem.isGlobal && menuItem.restaurantId?.toString() !== restaurantId) {
            throw new BadRequestError('Selected item does not belong to this branch');
        }
        if (menuItem.isClosed) {
            throw new BadRequestError('This product is currently unavailable');
        }
        if (menuItem.isGlobal) {
            const branchOverride = await this.branchMenuOverrideRepository.findOneByRestaurantAndMenu(
                restaurantId,
                itemId,
            );
            if (branchOverride?.isClosed) {
                throw new BadRequestError('This product is currently unavailable at this branch');
            }
        }
        const otherBranchCartItem = await this.cartRepository.findOtherBranchCartItem?.(userId, restaurantId);
        if (otherBranchCartItem) {
            throw new BadRequestError(
                'Your cart contains items from another branch. Please clear your cart before adding items from a different branch.',
            );
        }
        const cartItem: ICartDocument | null = await this.cartRepository.findCartItem(
            userId,
            restaurantId,
            itemId,
        );
        if (cartItem) throw new BadRequestError('Item already exist in the cart');
        const addedCartItem: ICartDocument = await this.cartRepository.createCartItem({
            ...cartData,
            userId,
        });

        return addedCartItem;
    };

    public getCartItemsByRestaurant = async ({
        userId,
        restaurantId,
        page,
        limit,
    }: GetCartItemsByRestaurantIdParams): Promise<ICartItemsData> => {
        const skip: number = getPaginationSkipValue(page, limit);

        const [cartItems, allCartItems]: [ICartDocument[], ICartDocument[]] = await Promise.all([
            this.cartRepository.findCartItemsByRestaurant({ userId, restaurantId, skip, limit }),
            this.cartRepository.findCartItemsByRestaurant({ userId, restaurantId }),
        ]);

        const cartItemsCount = allCartItems.length;
        const numberOfPages: number = getPaginationTotalNumberOfPages(cartItemsCount, limit);
        const summary = calculateCartSummary(allCartItems);

        return { cartItems, numberOfPages, summary };
    };

    public updateItemQuantity = async (
        userId: string,
        cartItemId: string,
        quantity: number,
    ): Promise<ICartDocument | null> => {
        await this.validateCartOwnership(cartItemId, userId);
        const updatedCartItem: ICartDocument | null = await this.cartRepository.updateCartItem(
            cartItemId,
            quantity,
        );

        return updatedCartItem;
    };

    public removeCartItem = async (cartItemId: string, userId: string): Promise<ICartDocument> => {
        const cartItem: ICartDocument = await this.validateCartOwnership(cartItemId, userId);
        await this.cartRepository.deleteCartItemById(cartItemId);
        return cartItem;
    };

    public removeCartItems = async (userId: string): Promise<{ deleted: boolean }> => {
        await this.cartRepository.deleteAllCartItems(userId);
        return { deleted: true };
    };

    private validateCartOwnership = async (cartItemId: string, userId: string): Promise<ICartDocument> => {
        const cartItem = await this.cartRepository.findCartItemById(cartItemId);
        if (!cartItem) throw new NotFoundError('Cart item not found');
        if (userId !== (cartItem.userId as IUserDocument)._id.toString()) {
            throw new ForbiddenError('You cannot modify others cart item');
        }
        return cartItem;
    };
}
