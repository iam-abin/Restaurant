import { autoInjectable } from 'tsyringe';
import { Types } from 'mongoose';
import {
    IAdminProductBranchStatusItem,
    IAdminProductBranchesData,
    IAdminProductItem,
    IAdminProductsPaginatedData,
    IMenu,
} from '../types';
import {
    BranchMenuOverrideRepository,
    CategoryRepository,
    CuisineRepository,
    MenuRepository,
    RestaurantRepository,
} from '../database/repositories';
import {
    BranchMenuOverrideModel,
    ICuisineDocument,
    IMenuDocument,
    RestaurantModel,
} from '../database/models';
import { getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import {
    invalidateCatalogCache,
    invalidateCuisineCache,
    invalidateLandingAndCatalogCache,
} from '../helpers/cache.helper';
import { S3Helper } from '../helpers/s3.helper';
import { BadRequestError, NotFoundError } from '../errors';

@autoInjectable()
export class GlobalProductService {
    constructor(
        private readonly menuRepository: MenuRepository,
        private readonly cuisineRepository: CuisineRepository,
        private readonly restaurantRepository: RestaurantRepository,
        private readonly branchMenuOverrideRepository: BranchMenuOverrideRepository,
        private readonly categoryRepository?: CategoryRepository,
        private readonly s3Helper: S3Helper = new S3Helper(),
    ) {}

    private resolveProductCategories = async (
        categoryId?: string | null,
        subCategoryId?: string | null,
    ): Promise<{
        categoryId: string | null;
        subCategoryId: string | null;
        categoryName?: string;
    }> => {
        const cleanCategoryId = categoryId?.trim() || null;
        const cleanSubCategoryId = subCategoryId?.trim() || null;

        if (!cleanCategoryId && cleanSubCategoryId) {
            throw new BadRequestError('Please select a parent category before selecting a subcategory');
        }
        if (!cleanCategoryId || !this.categoryRepository) {
            return { categoryId: null, subCategoryId: null };
        }

        const categoryDoc = await this.categoryRepository.findById(cleanCategoryId);
        if (!categoryDoc) throw new NotFoundError('Selected category not found');
        if (categoryDoc.parentId) {
            throw new BadRequestError('Selected category must be a top-level category');
        }

        if (cleanSubCategoryId) {
            const subDoc = await this.categoryRepository.findById(cleanSubCategoryId);
            if (!subDoc) throw new NotFoundError('Selected subcategory not found');
            if (subDoc.parentId?.toString() !== cleanCategoryId) {
                throw new BadRequestError('Selected subcategory does not belong to the chosen category');
            }
        }

        return {
            categoryId: cleanCategoryId,
            subCategoryId: cleanSubCategoryId,
            categoryName: categoryDoc.name,
        };
    };

    private resolveCuisine = async (cuisineName: string): Promise<ICuisineDocument> => {
        const normalized = cuisineName.trim().toLowerCase();
        const existing = await this.cuisineRepository.findCuisineByName(normalized);
        if (existing) return existing;
        const created = await this.cuisineRepository.createCuisine({ name: normalized });
        await invalidateCuisineCache();
        return created;
    };

    private getAllBranchesSummary = async () => {
        return RestaurantModel.find()
            .select('_id name isBlocked addressId ownerId')
            .populate('addressId', 'city country')
            .populate('ownerId', 'name')
            .sort({ createdAt: -1, name: 1 })
            .lean();
    };

    public getGlobalProductsPaginated = async (options: {
        page: number;
        limit: number;
        search?: string;
        status?: 'active' | 'disabled';
        cuisine?: string;
        categoryId?: string;
        subCategoryId?: string;
    }): Promise<IAdminProductsPaginatedData> => {
        const skip = getPaginationSkipValue(options.page, options.limit);
        let cuisineId: string | undefined;
        if (options.cuisine?.trim()) {
            const c = await this.cuisineRepository.findCuisineByName(options.cuisine.trim().toLowerCase());
            if (!c) {
                const totalBranches = await this.restaurantRepository.countRestaurants();
                return {
                    products: [],
                    numberOfPages: 0,
                    totalCount: 0,
                    page: options.page,
                    limit: options.limit,
                    summary: { totalProducts: 0, globallyActive: 0, globallyDisabled: 0, totalBranches },
                };
            }
            cuisineId = c._id.toString();
        }

        const [{ products, totalCount, summary }, allBranches] = await Promise.all([
            this.menuRepository.findGlobalProductsPaginated({
                search: options.search,
                status: options.status,
                cuisineId,
                categoryId: options.categoryId,
                subCategoryId: options.subCategoryId,
                skip,
                limit: options.limit,
            }),
            this.getAllBranchesSummary(),
        ]);

        const totalBranchesCount = allBranches.length;
        const productIds = products.map((p) => p._id);
        const overrides =
            productIds.length > 0
                ? await BranchMenuOverrideModel.find({ menuItemId: { $in: productIds } }).lean()
                : [];

        const overrideMap = new Map<string, boolean>();
        for (const o of overrides) {
            overrideMap.set(`${o.menuItemId.toString()}:${o.restaurantId.toString()}`, Boolean(o.isClosed));
        }

        const items: IAdminProductItem[] = products.map((product) => {
            const pid = product._id.toString();
            let activeCount = 0;
            let inactiveCount = 0;

            for (const branch of allBranches) {
                const bid = branch._id.toString();
                const isInactive =
                    Boolean(product.isClosed) ||
                    Boolean(branch.isBlocked) ||
                    overrideMap.get(`${pid}:${bid}`) === true;
                if (isInactive) {
                    inactiveCount += 1;
                } else {
                    activeCount += 1;
                }
            }

            const cuisineObj = product.cuisineId as unknown as { name?: string } | undefined;
            const categoryObj = product.categoryId as unknown as {
                _id?: Types.ObjectId;
                name?: string;
            } | null;
            const subCategoryObj = product.subCategoryId as unknown as {
                _id?: Types.ObjectId;
                name?: string;
            } | null;
            return {
                _id: pid,
                name: product.name,
                description: product.description,
                price: product.price,
                salePrice: product.salePrice,
                imageUrl: product.imageUrl,
                cuisine: cuisineObj?.name || 'general',
                categoryId: categoryObj?._id?.toString() ?? null,
                categoryName: categoryObj?.name ?? null,
                subCategoryId: subCategoryObj?._id?.toString() ?? null,
                subCategoryName: subCategoryObj?.name ?? null,
                featured: Boolean(product.featured),
                isGlobal: true,
                isClosed: Boolean(product.isClosed),
                activeBranchesCount: activeCount,
                inactiveBranchesCount: inactiveCount,
                totalBranchesCount,
                createdAt: (product as unknown as { createdAt?: Date }).createdAt,
            };
        });

        return {
            products: items,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, options.limit),
            totalCount,
            page: options.page,
            limit: options.limit,
            summary: { ...summary, totalBranches: totalBranchesCount },
        };
    };

    public createGlobalProduct = async (
        actorId: string,
        dto: Omit<IMenu, 'imageUrl' | 'restaurantId' | 'cuisineId'>,
        file?: Express.Multer.File,
    ): Promise<IMenuDocument> => {
        const providedUrl = (dto as { imageUrl?: string }).imageUrl?.trim() || dto.image?.trim();
        if (!file && !providedUrl) throw new BadRequestError('Product image file is required');
        const resolvedCategories = await this.resolveProductCategories(dto.categoryId, dto.subCategoryId);
        const cuisineLabel = dto.cuisine?.trim() || resolvedCategories.categoryName || 'general';
        const [cuisineDoc, imageUrl] = await Promise.all([
            this.resolveCuisine(cuisineLabel),
            file ? this.s3Helper.uploadMulterFile(file, 'menus') : Promise.resolve(providedUrl as string),
        ]);

        const created = await this.menuRepository.createMenuItem({
            name: dto.name,
            description: dto.description,
            price: Number(dto.price),
            salePrice: Number(dto.salePrice),
            featured: String(dto.featured) === 'true' || dto.featured === true,
            cuisineId: cuisineDoc._id.toString(),
            ...(resolvedCategories.categoryId ? { categoryId: resolvedCategories.categoryId } : {}),
            ...(resolvedCategories.subCategoryId ? { subCategoryId: resolvedCategories.subCategoryId } : {}),
            imageUrl,
            isGlobal: true,
            createdBy: actorId,
            isClosed: false,
        });

        await invalidateCatalogCache();
        const populated = await this.menuRepository.findMenuItemById(created._id.toString());
        if (!populated) throw new NotFoundError('Created product not found');
        return populated;
    };

    public updateGlobalProduct = async (
        menuItemId: string,
        dto: Partial<IMenu>,
        file?: Express.Multer.File,
    ): Promise<IMenuDocument> => {
        const existing = await this.menuRepository.findMenuItemById(menuItemId);
        if (!existing || !existing.isGlobal) {
            throw new NotFoundError('Global product not found');
        }

        const nextPrice = dto.price !== undefined ? Number(dto.price) : existing.price;
        const nextSalePrice = dto.salePrice !== undefined ? Number(dto.salePrice) : existing.salePrice;
        if (nextSalePrice > nextPrice) {
            throw new BadRequestError('Sale price must be less than or equal to the original price');
        }

        const shouldResolveCategories = dto.categoryId !== undefined || dto.subCategoryId !== undefined;
        const existingCatObj = existing.categoryId as unknown as { _id?: Types.ObjectId } | null;
        const effectiveCategoryId =
            dto.categoryId !== undefined ? dto.categoryId : (existingCatObj?._id?.toString() ?? null);
        const effectiveSubCategoryId = dto.subCategoryId !== undefined ? dto.subCategoryId : null;
        const resolvedCategories = shouldResolveCategories
            ? await this.resolveProductCategories(effectiveCategoryId, effectiveSubCategoryId)
            : null;

        let cuisineId: string | undefined;
        if (dto.cuisine?.trim()) {
            const cuisineDoc = await this.resolveCuisine(dto.cuisine);
            cuisineId = cuisineDoc._id.toString();
        }
        let imageUrl: string | undefined;
        if (dto.clearImage) {
            imageUrl = '';
        } else if (file) {
            imageUrl = await this.s3Helper.uploadMulterFile(file, 'menus');
        } else {
            const candidate = dto.imageUrl?.trim() || dto.image?.trim();
            if (candidate) imageUrl = candidate;
        }

        const updated = await this.menuRepository.updateMenuItem(menuItemId, {
            ...(dto.name !== undefined ? { name: dto.name } : {}),
            ...(dto.description !== undefined ? { description: dto.description } : {}),
            ...(dto.price !== undefined ? { price: nextPrice } : {}),
            ...(dto.salePrice !== undefined ? { salePrice: nextSalePrice } : {}),
            ...(dto.featured !== undefined
                ? { featured: String(dto.featured) === 'true' || dto.featured === true }
                : {}),
            ...(resolvedCategories
                ? {
                      categoryId: resolvedCategories.categoryId,
                      subCategoryId: resolvedCategories.subCategoryId,
                  }
                : {}),
            ...(cuisineId ? { cuisineId } : {}),
            ...(imageUrl !== undefined ? { imageUrl } : {}),
        });
        if (!updated) throw new NotFoundError('Global product not found');
        if (imageUrl !== undefined) {
            await this.s3Helper.deleteIfReplaced(existing.imageUrl, imageUrl);
        }
        await invalidateLandingAndCatalogCache();
        return updated;
    };

    public toggleGlobalProductStatus = async (menuItemId: string): Promise<IMenuDocument> => {
        const existing = await this.menuRepository.findMenuItemById(menuItemId);
        if (!existing || !existing.isGlobal) {
            throw new NotFoundError('Global product not found');
        }
        const updated = await this.menuRepository.updateMenuItem(menuItemId, {
            isClosed: !existing.isClosed,
        });
        if (!updated) throw new NotFoundError('Global product not found');
        await invalidateLandingAndCatalogCache();
        return updated;
    };

    public getProductBranchStatuses = async (options: {
        menuItemId: string;
        page: number;
        limit: number;
        search?: string;
        status?: 'active' | 'inactive';
    }): Promise<IAdminProductBranchesData> => {
        const product = await this.menuRepository.findMenuItemById(options.menuItemId);
        if (!product || !product.isGlobal) {
            throw new NotFoundError('Global product not found');
        }

        const [allBranches, overrides] = await Promise.all([
            this.getAllBranchesSummary(),
            this.branchMenuOverrideRepository.findByMenuItemId(options.menuItemId),
        ]);

        const overrideByBranch = new Map<string, boolean>(
            overrides.map((o) => [o.restaurantId.toString(), Boolean(o.isClosed)]),
        );

        const mappedAll: IAdminProductBranchStatusItem[] = allBranches.map((branch) => {
            const bid = branch._id.toString();
            const addr = branch.addressId as unknown as { city?: string; country?: string } | undefined;
            const owner = branch.ownerId as unknown as { name?: string } | undefined;
            const branchName = branch.name || owner?.name || 'Unnamed Branch';
            const branchIsBlocked = Boolean(branch.isBlocked);
            const globalDisabled = Boolean(product.isClosed);
            const branchDisabled = overrideByBranch.get(bid) ?? false;
            const isActiveForBranch = !branchIsBlocked && !globalDisabled && !branchDisabled;
            const disabledReason = globalDisabled
                ? 'global'
                : branchIsBlocked
                  ? 'branch_blocked'
                  : branchDisabled
                    ? 'branch'
                    : null;

            return {
                branchId: bid,
                branchName,
                city: addr?.city || '',
                country: addr?.country || '',
                branchIsBlocked,
                globalDisabled,
                branchDisabled,
                isActiveForBranch,
                disabledReason,
            };
        });

        const activeTotal = mappedAll.filter((b) => b.isActiveForBranch).length;
        const inactiveTotal = mappedAll.length - activeTotal;

        let filtered = mappedAll;
        if (options.search?.trim()) {
            const q = options.search.trim().toLowerCase();
            filtered = filtered.filter(
                (b) =>
                    b.branchName.toLowerCase().includes(q) ||
                    b.city.toLowerCase().includes(q) ||
                    b.country.toLowerCase().includes(q),
            );
        }
        if (options.status === 'active') {
            filtered = filtered.filter((b) => b.isActiveForBranch);
        } else if (options.status === 'inactive') {
            filtered = filtered.filter((b) => !b.isActiveForBranch);
        }

        const totalCount = filtered.length;
        const skip = getPaginationSkipValue(options.page, options.limit);
        const paginated = filtered.slice(skip, skip + options.limit);
        const cuisineObj = product.cuisineId as unknown as { name?: string } | undefined;

        return {
            product: {
                _id: product._id.toString(),
                name: product.name,
                imageUrl: product.imageUrl,
                cuisine: cuisineObj?.name || 'general',
                price: product.price,
                salePrice: product.salePrice,
                isClosed: Boolean(product.isClosed),
                isGlobal: true,
            },
            branches: paginated,
            counts: {
                active: activeTotal,
                inactive: inactiveTotal,
                total: mappedAll.length,
            },
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, options.limit),
            totalCount,
            page: options.page,
            limit: options.limit,
        };
    };

    public toggleBranchOverride = async (options: {
        menuItemId: string;
        restaurantId: string;
        actorId: string;
    }): Promise<{ branchId: string; menuItemId: string; isClosed: boolean }> => {
        if (!Types.ObjectId.isValid(options.menuItemId) || !Types.ObjectId.isValid(options.restaurantId)) {
            throw new BadRequestError('Invalid product or branch ID');
        }
        const [product, branch] = await Promise.all([
            this.menuRepository.findMenuItemById(options.menuItemId),
            this.restaurantRepository.findRestaurantById(options.restaurantId),
        ]);
        if (!product || !product.isGlobal) throw new NotFoundError('Global product not found');
        if (!branch) throw new NotFoundError('Branch not found');

        const existingOverride = await this.branchMenuOverrideRepository.findOneByRestaurantAndMenu(
            options.restaurantId,
            options.menuItemId,
        );
        const nextClosed = !(existingOverride?.isClosed ?? false);
        await this.branchMenuOverrideRepository.upsertOverride({
            restaurantId: options.restaurantId,
            menuItemId: options.menuItemId,
            isClosed: nextClosed,
            updatedBy: options.actorId,
        });

        await invalidateCatalogCache();
        return {
            branchId: options.restaurantId,
            menuItemId: options.menuItemId,
            isClosed: nextClosed,
        };
    };
}
