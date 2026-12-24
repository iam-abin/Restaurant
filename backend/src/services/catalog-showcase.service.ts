import { autoInjectable } from 'tsyringe';
import { Types } from 'mongoose';
import { CATALOG_CACHE_TTL_SECONDS } from '../constants';
import { ICategoryTreeItem } from '../types';
import { BranchMenuOverrideModel, MenuModel, RestaurantModel } from '../database/models';
import { CategoryRepository, MenuRepository } from '../database/repositories';
import { buildCatalogCacheKey, getOrSetCachedJson } from '../helpers/cache.helper';
import { getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';

interface IPublicCatalogBranchSummary {
    _id: string;
    name: string;
    city: string;
    country: string;
    deliveryTime: number;
    imageUrl: string;
}

interface IPublicCatalogShowcaseProduct {
    _id: string;
    name: string;
    description: string;
    price: number;
    salePrice: number;
    imageUrl: string;
    cuisine: string;
    categoryId: string | null;
    categoryName: string | null;
    subCategoryId: string | null;
    subCategoryName: string | null;
    featured: boolean;
    availableBranchesCount: number;
    availableBranches: IPublicCatalogBranchSummary[];
}

interface IPublicCatalogShowcaseResult {
    products: IPublicCatalogShowcaseProduct[];
    categories: ICategoryTreeItem[];
    branches: IPublicCatalogBranchSummary[];
    totalBranchesCount: number;
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
}

@autoInjectable()
export class CatalogShowcaseService {
    constructor(
        private readonly menuRepository: MenuRepository,
        private readonly categoryRepository: CategoryRepository,
    ) {}

    public getPublicCatalogShowcase = async (options: {
        page: number;
        limit: number;
        search?: string;
        categoryId?: string;
        subCategoryId?: string;
        featuredOnly?: boolean;
    }): Promise<IPublicCatalogShowcaseResult> => {
        const isCacheable = !options.search?.trim();
        if (!isCacheable) {
            return this.loadPublicCatalogShowcase(options);
        }

        const cacheKey = buildCatalogCacheKey(options);
        return getOrSetCachedJson(cacheKey, CATALOG_CACHE_TTL_SECONDS, () =>
            this.loadPublicCatalogShowcase(options),
        );
    };

    private loadPublicCatalogShowcase = async (options: {
        page: number;
        limit: number;
        search?: string;
        categoryId?: string;
        subCategoryId?: string;
        featuredOnly?: boolean;
    }): Promise<IPublicCatalogShowcaseResult> => {
        const skip = getPaginationSkipValue(options.page, options.limit);
        const filter: Record<string, unknown> = { isGlobal: true, isClosed: { $ne: true } };
        if (options.categoryId && Types.ObjectId.isValid(options.categoryId)) {
            filter.categoryId = options.categoryId;
        }
        if (options.subCategoryId && Types.ObjectId.isValid(options.subCategoryId)) {
            filter.subCategoryId = options.subCategoryId;
        }
        if (options.featuredOnly) {
            filter.featured = true;
        }
        if (options.search?.trim()) {
            const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            filter.$or = [{ name: regex }, { description: regex }];
        }

        const [rawProducts, totalFeaturedCount, categoryTree, rawBranches] = await Promise.all([
            this.menuRepository.findGlobalProductsPaginated({
                search: options.search,
                status: 'active',
                categoryId: options.categoryId,
                subCategoryId: options.subCategoryId,
                skip,
                limit: options.limit,
            }),
            options.featuredOnly ? MenuModel.countDocuments(filter) : Promise.resolve(0),
            this.categoryRepository.findActiveTree(),
            RestaurantModel.find({ isBlocked: { $ne: true } })
                .select('_id name deliveryTime imageUrl addressId ownerId')
                .populate('addressId', 'city country')
                .populate('ownerId', 'name')
                .sort({ createdAt: -1 })
                .lean(),
        ]);

        const productsSource = options.featuredOnly
            ? await MenuModel.find(filter)
                  .populate('cuisineId', ['_id', 'name'])
                  .populate('categoryId', ['_id', 'name'])
                  .populate('subCategoryId', ['_id', 'name'])
                  .sort({ featured: -1, createdAt: -1 })
                  .skip(skip)
                  .limit(options.limit)
                  .lean()
            : rawProducts.products;

        const productIds = productsSource.map((p) => p._id);
        const overrides =
            productIds.length > 0
                ? await BranchMenuOverrideModel.find({
                      menuItemId: { $in: productIds },
                      isClosed: true,
                  }).lean()
                : [];
        const disabledByProduct = new Map<string, Set<string>>();
        for (const o of overrides) {
            const pid = o.menuItemId.toString();
            const set = disabledByProduct.get(pid) ?? new Set<string>();
            set.add(o.restaurantId.toString());
            disabledByProduct.set(pid, set);
        }

        const activeBranches = rawBranches.map((branch) => {
            const addr = branch.addressId as unknown as { city?: string; country?: string } | undefined;
            const owner = branch.ownerId as unknown as { name?: string } | undefined;
            return {
                _id: branch._id.toString(),
                name: branch.name || owner?.name || 'Restro Branch',
                city: addr?.city || '',
                country: addr?.country || '',
                deliveryTime: branch.deliveryTime ?? 30,
                imageUrl: branch.imageUrl || '',
            };
        });

        const products = productsSource.map((product) => {
            const pid = product._id.toString();
            const disabledSet = disabledByProduct.get(pid) ?? new Set<string>();
            const availableBranches = activeBranches.filter((b) => !disabledSet.has(b._id));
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
                availableBranchesCount: availableBranches.length,
                availableBranches: availableBranches.slice(0, 6),
            };
        });

        const effectiveTotal = options.featuredOnly ? totalFeaturedCount : rawProducts.totalCount;
        return {
            products,
            categories: categoryTree,
            branches: activeBranches.slice(0, 8),
            totalBranchesCount: activeBranches.length,
            numberOfPages: getPaginationTotalNumberOfPages(effectiveTotal, options.limit),
            totalCount: effectiveTotal,
            page: options.page,
            limit: options.limit,
        };
    };
}
