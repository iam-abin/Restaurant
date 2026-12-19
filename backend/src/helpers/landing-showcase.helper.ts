import { Types } from 'mongoose';
import { BranchMenuOverrideModel, MenuModel, RestaurantModel } from '../database/models';
import {
    ILandingShowcaseProductBranch,
    ILandingShowcaseProductSummary,
    MAX_LANDING_BANNER_IMAGES,
    MAX_LANDING_SPOTLIGHT_DISHES,
} from '../types';

export const normalizeUniqueObjectIds = (ids: string[] = []): string[] => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const rawId of ids) {
        const trimmed = rawId.trim();
        if (!trimmed || !Types.ObjectId.isValid(trimmed) || seen.has(trimmed)) continue;
        seen.add(trimmed);
        result.push(trimmed);
        if (result.length >= MAX_LANDING_SPOTLIGHT_DISHES) break;
    }
    return result;
};

export const normalizeBannerImageUrls = (urls: string[] = []): string[] =>
    urls
        .map((url) => url.trim())
        .filter((url) => /^https?:\/\/.+/i.test(url))
        .slice(0, MAX_LANDING_BANNER_IMAGES);

export const hydrateSpotlightProductsByIds = async (
    orderedIds: string[],
): Promise<ILandingShowcaseProductSummary[]> => {
    const validIds = normalizeUniqueObjectIds(orderedIds);
    if (validIds.length === 0) return [];

    const [rawProducts, rawBranches, overrides] = await Promise.all([
        MenuModel.find({
            _id: { $in: validIds },
            isGlobal: true,
            isClosed: { $ne: true },
        })
            .populate('cuisineId', ['_id', 'name'])
            .populate('categoryId', ['_id', 'name'])
            .populate('subCategoryId', ['_id', 'name'])
            .lean(),
        RestaurantModel.find({ isBlocked: { $ne: true } })
            .select('_id name deliveryTime imageUrl addressId ownerId')
            .populate('addressId', 'city country')
            .populate('ownerId', 'name')
            .sort({ createdAt: -1 })
            .lean(),
        BranchMenuOverrideModel.find({
            menuItemId: { $in: validIds },
            isClosed: true,
        }).lean(),
    ]);

    const disabledByProduct = new Map<string, Set<string>>();
    for (const override of overrides) {
        const pid = override.menuItemId.toString();
        const set = disabledByProduct.get(pid) ?? new Set<string>();
        set.add(override.restaurantId.toString());
        disabledByProduct.set(pid, set);
    }

    const activeBranches: ILandingShowcaseProductBranch[] = rawBranches.map((branch) => {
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

    const productById = new Map<string, ILandingShowcaseProductSummary>();
    for (const product of rawProducts) {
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

        productById.set(pid, {
            _id: pid,
            name: product.name,
            description: product.description,
            price: product.price,
            salePrice: product.salePrice ?? product.price,
            imageUrl: product.imageUrl,
            cuisine: cuisineObj?.name || 'general',
            categoryId: categoryObj?._id?.toString() ?? null,
            categoryName: categoryObj?.name ?? null,
            subCategoryId: subCategoryObj?._id?.toString() ?? null,
            subCategoryName: subCategoryObj?.name ?? null,
            featured: Boolean(product.featured),
            availableBranchesCount: availableBranches.length,
            availableBranches: availableBranches.slice(0, 6),
        });
    }

    return validIds
        .map((id) => productById.get(id))
        .filter((item): item is ILandingShowcaseProductSummary => Boolean(item));
};
