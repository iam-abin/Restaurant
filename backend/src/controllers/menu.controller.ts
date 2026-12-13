import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { createSuccessResponse } from '../utils';
import { IMenuDocument } from '../database/models';
import { CatalogShowcaseService, CategoryService, GlobalProductService, MenuService } from '../services';
import { IJwtPayload, IMenu, Menu, MenuId, Pagination, RestaurantId } from '../types';
import { DEFAULT_LIMIT_VALUE, DEFAULT_PAGE_VALUE, HTTP_STATUS_CODE } from '../constants';

@autoInjectable()
export class MenuController {
    constructor(
        private readonly menuService: MenuService,
        private readonly globalProductService: GlobalProductService,
        private readonly categoryService: CategoryService,
        private readonly catalogShowcaseService: CatalogShowcaseService,
    ) {}

    public addMenuItem = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.currentUser as IJwtPayload;
        const file: Express.Multer.File = req.file!;
        const menu: IMenuDocument = await this.menuService.createMenuItem(
            userId,
            req.body as Omit<IMenu, 'imageUrl' | 'restaurantId' | 'cuisineId'>,
            file,
        );
        res.status(HTTP_STATUS_CODE.CREATED).json(createSuccessResponse('Menu created successfully', menu));
    };

    public getMenu = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const { page = DEFAULT_PAGE_VALUE, limit = DEFAULT_LIMIT_VALUE } = req.query as Pagination;

        const menu: Menu = await this.menuService.getMenu(restaurantId, page as number, limit as number);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Menus fetched successfully', menu));
    };

    public getMenuItem = async (req: Request, res: Response): Promise<void> => {
        const { menuItemId } = req.params as MenuId;
        const menu: IMenuDocument = await this.menuService.getMenuItem(menuItemId);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Menu item fetched successfully', menu));
    };

    public editMenuItem = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.currentUser as IJwtPayload;
        const { menuItemId } = req.params as MenuId;
        const file: Express.Multer.File = req.file!;

        const menu: IMenuDocument | null = await this.menuService.updateMenuItem(
            userId,
            menuItemId,
            req.body as Partial<IMenu>,
            file,
        );
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Menus updated successfully', menu));
    };

    public closeOpenMenuItem = async (req: Request, res: Response): Promise<void> => {
        const { menuItemId } = req.params;
        const { userId } = req.currentUser as IJwtPayload;
        const menuItem = await this.menuService.updateCloseMenuItemStatus(menuItemId, userId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(
                `menu item ${menuItem?.isClosed ? 'closed' : 'opened'} successfully`,
                menuItem,
            ),
        );
    };

    public getAdminProducts = async (req: Request, res: Response): Promise<void> => {
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const cuisine = typeof req.query.cuisine === 'string' ? req.query.cuisine : undefined;
        const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined;
        const subCategoryId =
            typeof req.query.subCategoryId === 'string' ? req.query.subCategoryId : undefined;
        const status =
            req.query.status === 'active' || req.query.status === 'disabled'
                ? (req.query.status as 'active' | 'disabled')
                : undefined;

        const data = await this.globalProductService.getGlobalProductsPaginated({
            page,
            limit,
            search,
            status,
            cuisine,
            categoryId,
            subCategoryId,
        });
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Products fetched successfully', data));
    };

    public createAdminProduct = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.currentUser as IJwtPayload;
        const product = await this.globalProductService.createGlobalProduct(
            userId,
            req.body as Omit<IMenu, 'imageUrl' | 'restaurantId' | 'cuisineId'>,
            req.file,
        );
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse('Global product created successfully', product),
        );
    };

    public updateAdminProduct = async (req: Request, res: Response): Promise<void> => {
        const { menuItemId } = req.params as MenuId;
        const product = await this.globalProductService.updateGlobalProduct(
            menuItemId,
            req.body as Partial<IMenu>,
            req.file,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Global product updated successfully', product),
        );
    };

    public toggleAdminProductStatus = async (req: Request, res: Response): Promise<void> => {
        const { menuItemId } = req.params as MenuId;
        const product = await this.globalProductService.toggleGlobalProductStatus(menuItemId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(
                `Product ${product.isClosed ? 'disabled across all branches' : 'enabled globally'} successfully`,
                product,
            ),
        );
    };

    public getAdminProductBranches = async (req: Request, res: Response): Promise<void> => {
        const { menuItemId } = req.params as MenuId;
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const status =
            req.query.status === 'active' || req.query.status === 'inactive'
                ? (req.query.status as 'active' | 'inactive')
                : undefined;

        const data = await this.globalProductService.getProductBranchStatuses({
            menuItemId,
            page,
            limit,
            search,
            status,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Product branch availability fetched successfully', data),
        );
    };

    public toggleAdminProductBranchOverride = async (req: Request, res: Response): Promise<void> => {
        const { menuItemId, restaurantId } = req.params as { menuItemId: string; restaurantId: string };
        const { userId } = req.currentUser as IJwtPayload;
        const result = await this.globalProductService.toggleBranchOverride({
            menuItemId,
            restaurantId,
            actorId: userId,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(
                `Branch availability ${result.isClosed ? 'disabled' : 'enabled'} successfully`,
                result,
            ),
        );
    };

    public getCategories = async (req: Request, res: Response): Promise<void> => {
        if (req.query.tree === 'true') {
            const tree = await this.categoryService.getCategoryTree();
            res.status(HTTP_STATUS_CODE.OK).json(
                createSuccessResponse('Category tree fetched successfully', tree),
            );
            return;
        }
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const parentId = typeof req.query.parentId === 'string' ? req.query.parentId : undefined;
        const type =
            req.query.type === 'category' || req.query.type === 'subcategory'
                ? (req.query.type as 'category' | 'subcategory')
                : undefined;
        const status =
            req.query.status === 'active' || req.query.status === 'inactive'
                ? (req.query.status as 'active' | 'inactive')
                : undefined;

        const data = await this.categoryService.getCategoriesPaginated({
            page,
            limit,
            search,
            type,
            parentId,
            status,
        });
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Categories fetched successfully', data));
    };

    public createCategory = async (req: Request, res: Response): Promise<void> => {
        const created = await this.categoryService.createCategory(
            req.body as { name: string; description?: string; parentId?: string | null },
        );
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse('Category created successfully', created),
        );
    };

    public updateCategory = async (req: Request, res: Response): Promise<void> => {
        const { categoryId } = req.params;
        const updated = await this.categoryService.updateCategory(
            categoryId,
            req.body as { name?: string; description?: string; parentId?: string | null; isActive?: boolean },
        );
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Category updated successfully', updated));
    };

    public getPublicCatalogShowcase = async (req: Request, res: Response): Promise<void> => {
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined;
        const subCategoryId =
            typeof req.query.subCategoryId === 'string' ? req.query.subCategoryId : undefined;
        const featuredOnly = req.query.featuredOnly === 'true';

        const data = await this.catalogShowcaseService.getPublicCatalogShowcase({
            page,
            limit,
            search,
            categoryId,
            subCategoryId,
            featuredOnly,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Catalog showcase fetched successfully', data),
        );
    };

    public toggleCategoryStatus = async (req: Request, res: Response): Promise<void> => {
        const { categoryId } = req.params;
        const updated = await this.categoryService.toggleCategoryStatus(categoryId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(
                `Category ${updated.isActive ? 'activated' : 'disabled'} successfully`,
                updated,
            ),
        );
    };
}
