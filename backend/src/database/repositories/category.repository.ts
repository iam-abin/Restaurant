import { Types } from 'mongoose';
import { singleton } from 'tsyringe';
import { ICategorySummaryItem, ICategoryTreeItem } from '../../types';
import { CategoryModel, ICategoryDocument } from '../models';

@singleton()
export class CategoryRepository {
    createCategory = async (data: {
        name: string;
        slug: string;
        description?: string;
        parentId?: string | null;
        isActive?: boolean;
    }): Promise<ICategoryDocument> => {
        const docs = await CategoryModel.create([
            {
                name: data.name,
                slug: data.slug,
                ...(data.description !== undefined ? { description: data.description } : {}),
                parentId: data.parentId ? new Types.ObjectId(data.parentId) : null,
                isActive: data.isActive ?? true,
            },
        ]);
        return docs[0];
    };

    findById = async (categoryId: string): Promise<ICategoryDocument | null> => {
        if (!Types.ObjectId.isValid(categoryId)) return null;
        return CategoryModel.findById(categoryId).lean<ICategoryDocument | null>();
    };

    findBySlugAndParent = async (
        slug: string,
        parentId: string | null,
    ): Promise<ICategoryDocument | null> => {
        return CategoryModel.findOne({
            slug: slug.toLowerCase(),
            parentId: parentId ? new Types.ObjectId(parentId) : null,
        }).lean<ICategoryDocument | null>();
    };

    updateCategory = async (
        categoryId: string,
        updateData: Partial<{
            name: string;
            slug: string;
            description: string;
            parentId: Types.ObjectId | null;
            isActive: boolean;
        }>,
    ): Promise<ICategoryDocument | null> => {
        return CategoryModel.findByIdAndUpdate(categoryId, updateData, { new: true });
    };

    findCategoriesPaginated = async (options: {
        search?: string;
        type?: 'category' | 'subcategory';
        parentId?: string;
        status?: 'active' | 'inactive';
        skip: number;
        limit: number;
    }): Promise<{
        categories: ICategorySummaryItem[];
        totalCount: number;
        summary: { total: number; topLevel: number; subCategories: number; active: number };
    }> => {
        const filter: Record<string, unknown> = {};
        if (options.type === 'category') {
            filter.parentId = null;
        } else if (options.type === 'subcategory') {
            filter.parentId = { $ne: null };
        }
        if (options.parentId && Types.ObjectId.isValid(options.parentId)) {
            filter.parentId = new Types.ObjectId(options.parentId);
        }
        if (options.status === 'active') {
            filter.isActive = true;
        } else if (options.status === 'inactive') {
            filter.isActive = false;
        }
        if (options.search && options.search.trim()) {
            const escaped = options.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            filter.$or = [{ name: regex }, { description: regex }];
        }

        const [rows, totalCount, total, topLevel, active, subCounts] = await Promise.all([
            CategoryModel.find(filter)
                .populate('parentId', 'name')
                .sort({ parentId: 1, name: 1 })
                .skip(options.skip)
                .limit(options.limit)
                .lean(),
            CategoryModel.countDocuments(filter),
            CategoryModel.countDocuments(),
            CategoryModel.countDocuments({ parentId: null }),
            CategoryModel.countDocuments({ isActive: true }),
            CategoryModel.aggregate<{ _id: Types.ObjectId; count: number }>([
                { $match: { parentId: { $ne: null } } },
                { $group: { _id: '$parentId', count: { $sum: 1 } } },
            ]),
        ]);

        const subCountByParent = new Map<string, number>(subCounts.map((s) => [s._id.toString(), s.count]));

        const categories: ICategorySummaryItem[] = rows.map((row) => {
            const parentObj = row.parentId as unknown as { _id?: Types.ObjectId; name?: string } | null;
            return {
                _id: row._id.toString(),
                name: row.name,
                slug: row.slug,
                description: row.description,
                parentId: parentObj?._id
                    ? { _id: parentObj._id.toString(), name: parentObj.name || '' }
                    : null,
                isActive: Boolean(row.isActive),
                subCategoriesCount: parentObj ? 0 : (subCountByParent.get(row._id.toString()) ?? 0),
                createdAt: (row as unknown as { createdAt?: Date }).createdAt,
            };
        });

        return {
            categories,
            totalCount,
            summary: {
                total,
                topLevel,
                subCategories: total - topLevel,
                active,
            },
        };
    };

    findActiveTree = async (): Promise<ICategoryTreeItem[]> => {
        const activeDocs = await CategoryModel.find({ isActive: true }).sort({ name: 1 }).lean();
        const childrenByParent = new Map<
            string,
            { _id: string; name: string; slug: string; description?: string }[]
        >();
        const topLevelDocs: typeof activeDocs = [];

        for (const doc of activeDocs) {
            if (!doc.parentId) {
                topLevelDocs.push(doc);
            } else {
                const pid = doc.parentId.toString();
                const list = childrenByParent.get(pid) ?? [];
                list.push({
                    _id: doc._id.toString(),
                    name: doc.name,
                    slug: doc.slug,
                    description: doc.description,
                });
                childrenByParent.set(pid, list);
            }
        }

        return topLevelDocs.map((cat) => ({
            _id: cat._id.toString(),
            name: cat.name,
            slug: cat.slug,
            description: cat.description,
            subCategories: childrenByParent.get(cat._id.toString()) ?? [],
        }));
    };
}
