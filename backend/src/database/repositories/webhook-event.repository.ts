import { singleton } from 'tsyringe';
import { ProcessedWebhookEventModel, WebhookEventProcessingStatus } from '../models';

const DEFAULT_WEBHOOK_EVENT_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface ClaimWebhookEventResult {
    claimed: boolean;
    existingStatus?: WebhookEventProcessingStatus;
    orderId?: string;
}

@singleton()
export class WebhookEventRepository {
    public claimEvent = async (
        eventId: string,
        eventType: string,
        ttlMs: number = DEFAULT_WEBHOOK_EVENT_TTL_MS,
    ): Promise<ClaimWebhookEventResult> => {
        try {
            await ProcessedWebhookEventModel.create({
                eventId,
                eventType,
                status: 'processing',
                expiresAt: new Date(Date.now() + ttlMs),
            });
            return { claimed: true };
        } catch (error: unknown) {
            const mongoError = error as { code?: number };
            if (mongoError?.code === 11000) {
                const existing = await ProcessedWebhookEventModel.findOne({ eventId }).lean();
                return {
                    claimed: false,
                    existingStatus: existing?.status ?? 'processing',
                    orderId: existing?.orderId,
                };
            }
            throw error;
        }
    };

    public markProcessed = async (eventId: string, orderId?: string): Promise<void> => {
        await ProcessedWebhookEventModel.updateOne(
            { eventId },
            {
                $set: {
                    status: 'processed',
                    ...(orderId ? { orderId } : {}),
                },
            },
        );
    };

    public releaseClaim = async (eventId: string): Promise<void> => {
        await ProcessedWebhookEventModel.deleteOne({
            eventId,
            status: 'processing',
        });
    };
}
