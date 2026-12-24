import mongoose, { ClientSession } from 'mongoose';
import { autoInjectable } from 'tsyringe';
import { IMenu, Menu, MenuAvailabilityItem } from '../types';
import {
    AddressRepository,
    BranchMenuOverrideRepository,
    CuisineRepository,
    MenuRepository,
    RestaurantCuisineRepository,
    RestaurantRepository,
} from '../database/repositories';
import {
    IAddressDocument,
    ICuisineDocument,
    IMenuDocument,
    IRestaurantCuisineDocument,
    IRestaurantDocument,
} from '../database/models';
import { executeTransaction, getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import {
    invalidateCatalogCache,
    invalidateCuisineCache,
    invalidateLandingAndCatalogCache,
    invalidateRestaurantCache,
} from '../helpers/cache.helper';
import { S3Helper } from '../helpers/s3.helper';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors';

@autoInjectable()
export class MenuService {
    constructor(
        private readonly menuRepository: MenuRepository,
        private readonly restaurantRepository: RestaurantRepository,
        private readonly cuisineRepository: CuisineRepository,
        private readonly restaurantCuisineRepository: RestaurantCuisineRepository,
        private readonly addressRepository: AddressRepository,
        private readonly branchMenuOverrideRepository: BranchMenuOverrideRepository,
        private readonly s3Helper: S3Helper = new S3Helper(),
    ) {}

    public createMenuItem = async (
        userId: string,
        menuData: Omit<IMenu, 'imageUrl' | 'restaurantId' | 'cuisineId'>,
        file?: Express.Multer.File,
    ): Promise<IMenuDocument> => {
        const createdMenu = await executeTransaction(async (session) => {
            const restaurant: IRestaurantDocument = await this.validateRestaurantOwnership(userId, session);
            const { cuisine } = menuData;
            const providedUrl =
                (menuData as { imageUrl?: string }).imageUrl?.trim() || menuData.image?.trim();
            if (!file && !providedUrl) throw new BadRequestError('Must have image file to create menu');
            const restaurantAddress =
                restaurant.addressId && typeof restaurant.addressId === 'object'
                    ? (restaurant.addressId as IAddressDocument)
                    : null;
            const addressData: IAddressDocument | null =
                restaurantAddress ?? (await this.addressRepository.findAddressByUserId(userId, session));
            if (!addressData) throw new BadRequestError('Must have address to create menu');

            const { city, country } = addressData;
            if (!city || !country) throw new BadRequestError('Must have city and country to create menu');

            const cuisineData: ICuisineDocument | null = await this.handleCuisine(
                cuisine,
                restaurant._id.toString(),
                session,
            );

            const imageUrl: string = file
                ? await this.s3Helper.uploadMulterFile(file, 'menus')
                : (providedUrl as string);
            const menu: IMenuDocument | null = await this.menuRepository.createMenuItem(
                {
                    ...menuData,
                    restaurantId: restaurant._id.toString(),
                    cuisineId: cuisineData._id.toString(),
                    isGlobal: false,
                    imageUrl,
                },
                session,
            );
            return menu;
        });

        await Promise.all([
            invalidateCuisineCache(),
            invalidateRestaurantCache(createdMenu.restaurantId?.toString()),
        ]);
        return createdMenu;
    };

    public getMenu = async (restaurantId: string, page: number, limit: number): Promise<Menu> => {
        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantById(restaurantId);
        if (!restaurant) throw new NotFoundError('Restaurant not found');
        const skip: number = getPaginationSkipValue(page, limit);

        const [rawMenu, totalCount]: [IMenuDocument[], number] = await Promise.all([
            this.menuRepository.findMenu(restaurantId, skip, limit),
            this.menuRepository.countRestaurantMenuItems(restaurantId),
        ]);

        const menuIds = rawMenu.map((item) => item._id.toString());
        const overrides = await this.branchMenuOverrideRepository.findByRestaurantAndMenuIds(
            restaurantId,
            menuIds,
        );
        const overrideMap = new Map<string, boolean>(
            overrides.map((o) => [o.menuItemId.toString(), Boolean(o.isClosed)]),
        );

        const menu: MenuAvailabilityItem[] = rawMenu.map((item) => {
            const globalDisabled = Boolean(item.isGlobal && item.isClosed);
            const branchDisabled = Boolean(item.isGlobal && overrideMap.get(item._id.toString()));
            return {
                ...(item as unknown as Record<string, unknown>),
                globalDisabled,
                branchDisabled,
                isClosed: item.isGlobal ? globalDisabled || branchDisabled : Boolean(item.isClosed),
            } as unknown as MenuAvailabilityItem;
        });

        const numberOfPages: number = getPaginationTotalNumberOfPages(totalCount, limit);
        return { menu, numberOfPages };
    };

    public getMenuItem = async (menuId: string): Promise<IMenuDocument> => {
        const menu: IMenuDocument | null = await this.menuRepository.findMenuItemById(menuId);
        if (!menu) throw new NotFoundError('Menu not found');
        return menu;
    };

    public updateMenuItem = async (
        userId: string,
        menuItemId: string,
        updateData: Partial<IMenu>,
        file?: Express.Multer.File,
    ): Promise<IMenuDocument | null> => {
        const updatedMenu = await executeTransaction(async (session) => {
            const restaurant: IRestaurantDocument = await this.validateRestaurantOwnership(userId, session);

            const menu: IMenuDocument | null = await this.menuRepository.findMenuItemById(
                menuItemId,
                session,
            );
            if (!menu) throw new NotFoundError('Menu not found');
            if (menu.isGlobal) {
                throw new ForbiddenError('Global catalog products can only be edited by Super Admin');
            }
            if (menu.restaurantId?.toString() !== restaurant._id.toString()) {
                throw new ForbiddenError('You can only edit menu items belonging to your assigned branch');
            }

            if (updateData.salePrice && updateData.salePrice > menu.price) {
                throw new BadRequestError('Sale price must be less than or equal to the original price');
            }
            if (updateData.price && updateData.price < menu.salePrice) {
                throw new BadRequestError('price must be grater than or equal to the original sale price');
            }

            const { cuisine } = updateData;
            let cuisineData: ICuisineDocument | null = null;
            if (cuisine) {
                cuisineData = await this.handleCuisine(cuisine, restaurant._id.toString(), session);
            }

            if (!cuisineData) throw new BadRequestError('Menu must have a cuisine');

            let imageUrl: string | undefined;
            if (updateData.clearImage) {
                imageUrl = '';
            } else if (file) {
                imageUrl = await this.s3Helper.uploadMulterFile(file, 'menus');
            } else {
                const candidate = updateData.imageUrl?.trim() || updateData.image?.trim();
                if (candidate) imageUrl = candidate;
            }

            const updatedMenu: IMenuDocument | null = await this.menuRepository.updateMenuItem(
                menuItemId,
                {
                    ...updateData,
                    cuisineId: cuisineData._id.toString(),
                    imageUrl,
                },
                session,
            );
            if (imageUrl !== undefined) {
                await this.s3Helper.deleteIfReplaced(menu.imageUrl, imageUrl);
            }
            return updatedMenu;
        });

        await Promise.all([
            invalidateCuisineCache(),
            invalidateLandingAndCatalogCache(),
            invalidateRestaurantCache(updatedMenu?.restaurantId?.toString()),
        ]);
        return updatedMenu;
    };

    public updateCloseMenuItemStatus = async (
        menuItemId: string,
        actorUserId?: string,
    ): Promise<MenuAvailabilityItem | null> => {
        const menuItem: IMenuDocument | null = await this.menuRepository.findMenuItemById(menuItemId);
        if (!menuItem) throw new NotFoundError('This menuItem does not exist');

        if (!actorUserId) {
            throw new ForbiddenError('Branch context is required to toggle branch availability');
        }
        const branch = await this.restaurantRepository.findRestaurantForCompanyUser(actorUserId);
        if (!branch) throw new NotFoundError('Branch not found for this user');

        const branchId = branch._id.toString();
        if (menuItem.isGlobal) {
            if (menuItem.isClosed) {
                throw new BadRequestError(
                    'This product is disabled globally by Super Admin and cannot be enabled by a branch',
                );
            }

            const existingOverride = await this.branchMenuOverrideRepository.findOneByRestaurantAndMenu(
                branchId,
                menuItemId,
            );
            const nextBranchClosed = !(existingOverride?.isClosed ?? false);
            await this.branchMenuOverrideRepository.upsertOverride({
                restaurantId: branchId,
                menuItemId,
                isClosed: nextBranchClosed,
                updatedBy: actorUserId,
            });
            await invalidateCatalogCache();

            return {
                ...(menuItem as unknown as Record<string, unknown>),
                globalDisabled: false,
                branchDisabled: nextBranchClosed,
                isClosed: nextBranchClosed,
            } as unknown as MenuAvailabilityItem;
        }

        if (menuItem.restaurantId?.toString() !== branchId) {
            throw new ForbiddenError('You can only toggle menu items belonging to your assigned branch');
        }

        const updated = await this.menuRepository.updateMenuItem(menuItemId, {
            isClosed: !menuItem.isClosed,
        });
        await Promise.all([
            invalidateCatalogCache(),
            invalidateRestaurantCache(menuItem.restaurantId?.toString()),
        ]);
        return updated as unknown as MenuAvailabilityItem | null;
    };

    private validateRestaurantOwnership = async (
        userId: string,
        session?: ClientSession,
    ): Promise<IRestaurantDocument> => {
        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantForCompanyUser(userId, session);
        if (!restaurant) throw new NotFoundError('Restaurant not found');
        return restaurant;
    };

    private handleCuisine = async (
        cuisineName: string,
        restaurantId: string,
        session: mongoose.ClientSession,
    ): Promise<ICuisineDocument> => {
        let cuisine: ICuisineDocument | null = await this.cuisineRepository.findCuisineByName(cuisineName);
        if (!cuisine) {
            cuisine = await this.cuisineRepository.createCuisine({ name: cuisineName }, session);
        }

        const restaurantCuisine: IRestaurantCuisineDocument | null =
            await this.restaurantCuisineRepository.findRestaurantCuisine(
                restaurantId,
                cuisine._id.toString(),
            );
        if (!restaurantCuisine) {
            await this.restaurantCuisineRepository.createRestaurant(
                { cuisineId: cuisine._id.toString(), restaurantId },
                session,
            );
        }

        return cuisine;
    };
}
