import mongoose, { Document, Schema } from 'mongoose';

export type WebhookEventProcessingStatus = 'processing' | 'processed';

export interface IProcessedWebhookEventDocument extends Document {
    eventId: string;
    eventType: string;
    status: WebhookEventProcessingStatus;
    orderId?: string;
    expiresAt: Date;
    createdAt?: Date;
    updatedAt?: Date;
}

const processedWebhookEventSchema = new Schema<IProcessedWebhookEventDocument>(
    {
        eventId: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        eventType: {
            type: String,
            required: true,
            trim: true,
        },
        status: {
            type: String,
            required: true,
            enum: ['processing', 'processed'],
            default: 'processing',
        },
        orderId: {
            type: String,
            required: false,
        },
        expiresAt: {
            type: Date,
            required: true,
            index: { expireAfterSeconds: 0 },
        },
    },
    {
        timestamps: true,
    },
);

export const ProcessedWebhookEventModel = mongoose.model<IProcessedWebhookEventDocument>(
    'ProcessedWebhookEvent',
    processedWebhookEventSchema,
);
