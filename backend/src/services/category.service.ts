import { Types } from 'mongoose';
import { autoInjectable } from 'tsyringe';
import { CACHE_CATEGORY_TREE_KEY, LOOKUP_CACHE_TTL_SECONDS } from '../constants';
import { ICategoriesPaginatedData, ICategoryTreeItem } from '../types';
import { CategoryRepository } from '../database/repositories';
import { ICategoryDocument } from '../database/models';
import { getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import { getCachedJson, invalidateCategoryCache, setCachedJson } from '../helpers/cache.helper';
import { BadRequestError, NotFoundError } from '../errors';

const toSlug = (value: string): string =>
    value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

@autoInjectable()
export class CategoryService {
    constructor(private readonly categoryRepository: CategoryRepository) {}

    public getCategoryTree = async (): Promise<ICategoryTreeItem[]> => {
        const cached = await getCachedJson<ICategoryTreeItem[]>(CACHE_CATEGORY_TREE_KEY);
        if (cached) return cached;

        const tree = await this.categoryRepository.findActiveTree();
        await setCachedJson(CACHE_CATEGORY_TREE_KEY, tree, LOOKUP_CACHE_TTL_SECONDS);
        return tree;
    };

    public getCategoriesPaginated = async (options: {
        page: number;
        limit: number;
        search?: string;
        type?: 'category' | 'subcategory';
        parentId?: string;
        status?: 'active' | 'inactive';
    }): Promise<ICategoriesPaginatedData> => {
        const skip = getPaginationSkipValue(options.page, options.limit);
        const { categories, totalCount, summary } = await this.categoryRepository.findCategoriesPaginated({
            search: options.search,
            type: options.type,
            parentId: options.parentId,
            status: options.status,
            skip,
            limit: options.limit,
        });

        return {
            categories,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, options.limit),
            totalCount,
            page: options.page,
            limit: options.limit,
            summary,
        };
    };

    public createCategory = async (dto: {
        name: string;
        description?: string;
        parentId?: string | null;
    }): Promise<ICategoryDocument> => {
        const cleanName = dto.name.trim();
        const slug = toSlug(cleanName);
        if (!slug) throw new BadRequestError('Valid category name is required');

        const parentId = dto.parentId?.trim() || null;
        if (parentId) {
            const parent = await this.categoryRepository.findById(parentId);
            if (!parent) throw new NotFoundError('Parent category not found');
            if (parent.parentId) {
                throw new BadRequestError('Subcategories can only be created under top-level categories');
            }
        }

        const existing = await this.categoryRepository.findBySlugAndParent(slug, parentId);
        if (existing) {
            throw new BadRequestError(
                parentId
                    ? 'A subcategory with this name already exists under the selected category'
                    : 'A category with this name already exists',
            );
        }

        const created = await this.categoryRepository.createCategory({
            name: cleanName,
            slug,
            description: dto.description?.trim(),
            parentId,
            isActive: true,
        });
        await invalidateCategoryCache();
        return created;
    };

    public updateCategory = async (
        categoryId: string,
        dto: { name?: string; description?: string; parentId?: string | null; isActive?: boolean },
    ): Promise<ICategoryDocument> => {
        const existing = await this.categoryRepository.findById(categoryId);
        if (!existing) throw new NotFoundError('Category not found');

        const nextName = dto.name !== undefined ? dto.name.trim() : existing.name;
        const nextSlug = toSlug(nextName);
        if (!nextSlug) throw new BadRequestError('Valid category name is required');

        const nextParentId =
            dto.parentId !== undefined
                ? dto.parentId?.trim() || null
                : (existing.parentId?.toString() ?? null);

        if (nextParentId) {
            if (nextParentId === categoryId) {
                throw new BadRequestError('Category cannot be its own parent');
            }
            const parent = await this.categoryRepository.findById(nextParentId);
            if (!parent) throw new NotFoundError('Parent category not found');
            if (parent.parentId) {
                throw new BadRequestError('Subcategories must belong to a top-level category');
            }
        }

        const duplicate = await this.categoryRepository.findBySlugAndParent(nextSlug, nextParentId);
        if (duplicate && duplicate._id.toString() !== categoryId) {
            throw new BadRequestError('A category with this name already exists at this level');
        }

        const updated = await this.categoryRepository.updateCategory(categoryId, {
            ...(dto.name !== undefined ? { name: nextName, slug: nextSlug } : {}),
            ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
            ...(dto.parentId !== undefined
                ? { parentId: nextParentId ? new Types.ObjectId(nextParentId) : null }
                : {}),
            ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        });
        if (!updated) throw new NotFoundError('Category not found');
        await invalidateCategoryCache();
        return updated;
    };

    public toggleCategoryStatus = async (categoryId: string): Promise<ICategoryDocument> => {
        const existing = await this.categoryRepository.findById(categoryId);
        if (!existing) throw new NotFoundError('Category not found');
        const updated = await this.categoryRepository.updateCategory(categoryId, {
            isActive: !existing.isActive,
        });
        if (!updated) throw new NotFoundError('Category not found');
        await invalidateCategoryCache();
        return updated;
    };
}
