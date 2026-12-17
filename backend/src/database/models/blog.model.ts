import mongoose, { Document, Schema, Types } from 'mongoose';
import { BLOG_STATUSES, BLOG_TEMPLATES, BlogStatus, BlogTemplate, IBlog } from '../../types';
import { omitDocFields } from '../../utils';

export interface IBlogDocument extends Document, Omit<IBlog, 'authorId'> {
    _id: Types.ObjectId;
    authorId: Types.ObjectId;
    template: BlogTemplate;
    status: BlogStatus;
    createdAt: Date;
    updatedAt: Date;
}

const blogSchema = new Schema<IBlogDocument>(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            index: true,
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true,
            index: true,
        },
        excerpt: {
            type: String,
            required: true,
            trim: true,
        },
        content: {
            type: String,
            required: true,
        },
        template: {
            type: String,
            required: true,
            enum: BLOG_TEMPLATES,
            default: 'editorial',
            index: true,
        },
        category: {
            type: String,
            required: true,
            trim: true,
            default: 'Stories',
        },
        tags: {
            type: [String],
            default: [],
        },
        coverImageUrl: {
            type: String,
            trim: true,
            required: false,
        },
        highlightText: {
            type: String,
            trim: true,
            required: false,
        },
        status: {
            type: String,
            required: true,
            enum: BLOG_STATUSES,
            default: 'draft',
            index: true,
        },
        readingTimeMinutes: {
            type: Number,
            required: true,
            default: 1,
        },
        publishedAt: {
            type: Date,
            required: false,
            default: null,
        },
        authorId: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: true,
            index: true,
        },
        authorName: {
            type: String,
            required: true,
            trim: true,
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform: omitDocFields,
        },
    },
);

export const BlogModel = mongoose.model<IBlogDocument>('Blog', blogSchema);
