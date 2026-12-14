import mongoose, { ClientSession, Types } from 'mongoose';
import { singleton } from 'tsyringe';
import { IMenu } from '../../types';
import { IMenuDocument, MenuModel } from '../models';

@singleton()
export class MenuRepository {
    private readonly excludedFields: string[] = ['-createdAt', '-updatedAt', '-__v'];

    createMenuItem = async (
        menuData: Omit<IMenu, 'cuisine'>,
        session?: mongoose.ClientSession,
    ): Promise<IMenuDocument> => {
        const menu: IMenuDocument[] = await MenuModel.create([menuData], { session });
        return menu[0];
    };

    findMenuItemById = async (
        menuItemId: string,
        session?: ClientSession | null,
    ): Promise<IMenuDocument | null> => {
        return await MenuModel.findById(menuItemId)
            .populate('cuisineId', ['-_id', 'name'])
            .populate('categoryId', ['_id', 'name'])
            .populate('subCategoryId', ['_id', 'name'])
            .session(session ?? null)
            .lean<IMenuDocument | null>();
    };

    findMenu = async (
        restaurantId: string,
        skip: number = 0,
        limit: number = 0,
    ): Promise<IMenuDocument[]> => {
        const filter = Types.ObjectId.isValid(restaurantId)
            ? { $or: [{ isGlobal: true }, { restaurantId }] }
            : { isGlobal: true };

        return await MenuModel.find(filter)
            .populate('cuisineId', ['-_id', 'name'])
            .populate('categoryId', ['_id', 'name'])
            .populate('subCategoryId', ['_id', 'name'])
            .sort({ isGlobal: -1, updatedAt: -1 })
            .skip(skip)
            .limit(limit)
            .select(this.excludedFields)
            .lean<IMenuDocument[]>();
    };

    updateMenuItem = async (
        menuId: string,
        updatedData: Partial<Omit<IMenu, 'cuisine'>>,
        session?: ClientSession,
    ): Promise<IMenuDocument | null> => {
        const menu: IMenuDocument | null = await MenuModel.findByIdAndUpdate(menuId, updatedData, {
            new: true,
            session,
        })
            .populate('cuisineId', ['-_id', 'name'])
            .populate('categoryId', ['_id', 'name'])
            .populate('subCategoryId', ['_id', 'name']);
        return menu;
    };

    countRestaurantMenuItems = async (restaurantId: string): Promise<number> => {
        const filter = Types.ObjectId.isValid(restaurantId)
            ? { $or: [{ isGlobal: true }, { restaurantId }] }
            : { isGlobal: true };
        return MenuModel.countDocuments(filter);
    };

    findGlobalProductsPaginated = async (options: {
        search?: string;
        status?: 'active' | 'disabled';
        cuisineId?: string;
        categoryId?: string;
        subCategoryId?: string;
        skip: number;
        limit: number;
    }): Promise<{
        products: IMenuDocument[];
        totalCount: number;
        summary: { totalProducts: number; globallyActive: number; globallyDisabled: number };
    }> => {
        const filter: Record<string, unknown> = { isGlobal: true };
        if (options.status === 'active') filter.isClosed = { $ne: true };
        if (options.status === 'disabled') filter.isClosed = true;
        if (options.cuisineId && Types.ObjectId.isValid(options.cuisineId)) {
            filter.cuisineId = options.cuisineId;
        }
        if (options.categoryId && Types.ObjectId.isValid(options.categoryId)) {
            filter.categoryId = options.categoryId;
        }
        if (options.subCategoryId && Types.ObjectId.isValid(options.subCategoryId)) {
            filter.subCategoryId = options.subCategoryId;
        }
        if (options.search && options.search.trim()) {
            const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            filter.$or = [{ name: regex }, { description: regex }];
        }

        const [products, totalCount, totalProducts, globallyDisabled] = await Promise.all([
            MenuModel.find(filter)
                .populate('cuisineId', ['_id', 'name'])
                .populate('categoryId', ['_id', 'name'])
                .populate('subCategoryId', ['_id', 'name'])
                .sort({ createdAt: -1, name: 1 })
                .skip(options.skip)
                .limit(options.limit)
                .lean<IMenuDocument[]>(),
            MenuModel.countDocuments(filter),
            MenuModel.countDocuments({ isGlobal: true }),
            MenuModel.countDocuments({ isGlobal: true, isClosed: true }),
        ]);

        return {
            products,
            totalCount,
            summary: {
                totalProducts,
                globallyActive: totalProducts - globallyDisabled,
                globallyDisabled,
            },
        };
    };
}
