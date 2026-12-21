import mongoose from 'mongoose';
import { singleton } from 'tsyringe';
import { IKnowledgeDocumentDoc, KnowledgeDocumentModel, MenuModel, RestaurantModel } from '../models';
import { IKnowledgeDocument, KnowledgeCategory, KnowledgeSourceType } from '../../types';

export interface CreateKnowledgeDocumentInput {
    title: string;
    category: KnowledgeCategory;
    sourceType?: KnowledgeSourceType;
    sourceKey?: string;
    content: string;
    tags: string[];
    fileUrl?: string;
    fileKey?: string;
    isActive: boolean;
    chunkCount?: number;
    createdBy?: string;
    updatedBy?: string;
}

@singleton()
export class KnowledgeBaseRepository {
    public createDocument = async (input: CreateKnowledgeDocumentInput): Promise<IKnowledgeDocumentDoc> => {
        return KnowledgeDocumentModel.create(input);
    };

    public findDocumentById = async (docId: string): Promise<IKnowledgeDocumentDoc | null> => {
        if (!mongoose.Types.ObjectId.isValid(docId)) return null;
        return KnowledgeDocumentModel.findById(docId).lean<IKnowledgeDocumentDoc | null>();
    };

    public findDocumentBySourceKey = async (sourceKey: string): Promise<IKnowledgeDocumentDoc | null> => {
        return KnowledgeDocumentModel.findOne({ sourceKey }).lean<IKnowledgeDocumentDoc | null>();
    };

    public updateDocumentById = async (
        docId: string,
        updateData: Partial<{
            title: string;
            category: KnowledgeCategory;
            sourceType: KnowledgeSourceType;
            content: string;
            tags: string[];
            fileUrl: string;
            fileKey: string;
            isActive: boolean;
            chunkCount: number;
            updatedBy: string;
        }>,
    ): Promise<IKnowledgeDocumentDoc | null> => {
        if (!mongoose.Types.ObjectId.isValid(docId)) return null;
        return KnowledgeDocumentModel.findByIdAndUpdate(
            docId,
            { $set: updateData },
            { new: true },
        ).lean<IKnowledgeDocumentDoc | null>();
    };

    public updateDocumentChunkCount = async (docId: string, chunkCount: number): Promise<void> => {
        if (!mongoose.Types.ObjectId.isValid(docId)) return;
        await KnowledgeDocumentModel.updateOne({ _id: docId }, { $set: { chunkCount } });
    };

    public deleteDocumentById = async (docId: string): Promise<IKnowledgeDocumentDoc | null> => {
        if (!mongoose.Types.ObjectId.isValid(docId)) return null;
        return KnowledgeDocumentModel.findByIdAndDelete(docId).lean<IKnowledgeDocumentDoc | null>();
    };

    public findDocumentsPaginated = async (params: {
        search?: string;
        category?: KnowledgeCategory;
        isActive?: boolean;
        skip: number;
        limit: number;
    }): Promise<{
        documents: IKnowledgeDocument[];
        totalCount: number;
        stats: { totalDocs: number; activeDocs: number; totalChunks: number };
    }> => {
        const filter: Record<string, unknown> = {};
        if (params.category) {
            filter.category = params.category;
        }
        if (typeof params.isActive === 'boolean') {
            filter.isActive = params.isActive;
        }
        if (params.search && params.search.trim()) {
            const escaped = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const regex = new RegExp(escaped, 'i');
            filter.$or = [{ title: regex }, { content: regex }, { tags: regex }];
        }

        const [documents, totalCount, totalDocs, activeDocs, chunkTotals] = await Promise.all([
            KnowledgeDocumentModel.find(filter)
                .sort({ updatedAt: -1, createdAt: -1 })
                .skip(params.skip)
                .limit(params.limit)
                .lean<IKnowledgeDocument[]>(),
            KnowledgeDocumentModel.countDocuments(filter),
            KnowledgeDocumentModel.countDocuments({}),
            KnowledgeDocumentModel.countDocuments({ isActive: true }),
            KnowledgeDocumentModel.aggregate<{ total: number }>([
                { $match: { isActive: true } },
                { $group: { _id: null, total: { $sum: '$chunkCount' } } },
            ]),
        ]);

        return {
            documents,
            totalCount,
            stats: {
                totalDocs,
                activeDocs,
                totalChunks: chunkTotals[0]?.total ?? 0,
            },
        };
    };

    public findAllDocuments = async (): Promise<IKnowledgeDocumentDoc[]> => {
        return KnowledgeDocumentModel.find({}).sort({ updatedAt: -1 }).lean<IKnowledgeDocumentDoc[]>();
    };

    public findSuggestedActiveTitles = async (limit: number = 5): Promise<string[]> => {
        const docs = await KnowledgeDocumentModel.find({ isActive: true })
            .sort({ updatedAt: -1 })
            .limit(limit)
            .select({ title: 1 })
            .lean<Array<{ title: string }>>();
        return docs.map((d) => d.title);
    };

    public findActiveBranchesForSync = async () => {
        return RestaurantModel.find({ isBlocked: false })
            .select({ name: 1, city: 1, country: 1, deliveryTime: 1, cuisines: 1 })
            .limit(60)
            .lean();
    };

    public findActiveMenusForSync = async () => {
        return MenuModel.find({ isClosed: false, globalDisabled: { $ne: true } })
            .select({ name: 1, description: 1, price: 1, salePrice: 1, category: 1, isVeg: 1, isGlobal: 1 })
            .limit(120)
            .lean();
    };
}
