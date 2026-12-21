import mongoose, { Document, Schema, Types } from 'mongoose';
import {
    IKnowledgeDocument,
    KNOWLEDGE_CATEGORIES,
    KnowledgeCategory,
    KnowledgeSourceType,
} from '../../types';
import { omitDocFields } from '../../utils';
import { KB_CONTENT_MAX_LENGTH, KB_TITLE_MAX_LENGTH } from '../../validations/validation-limits';

export interface IKnowledgeDocumentDoc
    extends Document,
        Omit<IKnowledgeDocument, '_id' | 'createdBy' | 'updatedBy'> {
    _id: Types.ObjectId;
    category: KnowledgeCategory;
    sourceType: KnowledgeSourceType;
    createdBy?: Types.ObjectId;
    updatedBy?: Types.ObjectId;
}

const knowledgeDocumentSchema = new Schema<IKnowledgeDocumentDoc>(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: KB_TITLE_MAX_LENGTH,
        },
        category: {
            type: String,
            required: true,
            enum: KNOWLEDGE_CATEGORIES,
            default: 'general',
            index: true,
        },
        sourceType: {
            type: String,
            required: true,
            enum: ['manual', 'text_upload', 'file_upload', 'branch_sync'],
            default: 'manual',
        },
        sourceKey: {
            type: String,
            required: false,
            trim: true,
            unique: true,
            sparse: true,
        },
        content: {
            type: String,
            required: true,
            trim: true,
            maxlength: KB_CONTENT_MAX_LENGTH,
        },
        tags: {
            type: [{ type: String, trim: true, lowercase: true }],
            default: [],
        },
        fileUrl: {
            type: String,
            required: false,
            trim: true,
        },
        fileKey: {
            type: String,
            required: false,
            trim: true,
        },
        isActive: {
            type: Boolean,
            required: true,
            default: true,
            index: true,
        },
        chunkCount: {
            type: Number,
            required: true,
            default: 0,
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
        },
        updatedBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
        },
    },
    {
        timestamps: true,
        collection: 'knowledge_documents',
        toJSON: {
            transform: omitDocFields,
        },
    },
);

knowledgeDocumentSchema.index({ createdAt: -1 });

export const KnowledgeDocumentModel = mongoose.model<IKnowledgeDocumentDoc>(
    'KnowledgeDocument',
    knowledgeDocumentSchema,
);
