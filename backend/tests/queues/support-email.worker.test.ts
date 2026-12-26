import 'reflect-metadata';
import { sendEmail } from '../../src/utils';
import {
    enqueueSupportEmail,
    ISupportAcknowledgementEmailJobData,
    ISupportReplyEmailJobData,
} from '../../src/queues/support-email.queue';
import { processSupportEmailJob } from '../../src/workers/support-email.worker';
import {
    getSupportAcknowledgementEmailTemplate,
    getSupportReplyEmailTemplate,
} from '../../src/templates/support-email';
import { SUPPORT_ACKNOWLEDGEMENT_EMAIL_JOB, SUPPORT_REPLY_EMAIL_JOB } from '../../src/constants';

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        sendEmail: jest.fn(),
        winstonLogError: jest.fn(),
        winstonLogInfo: jest.fn(),
    };
});

describe('BullMQ Contact Us & Support email queue & worker', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    test('enqueueSupportEmail enqueues acknowledgement and reply jobs and fails open if Redis rejects', async () => {
        const mockQueue = { add: jest.fn().mockResolvedValue({ id: 'job-1' }) };

        const ackPayload: ISupportAcknowledgementEmailJobData = {
            kind: 'acknowledgement',
            toEmail: 'guest@example.com',
            name: 'Guest Client',
            referenceNumber: 'CNT-123456',
            type: 'contact',
            subject: 'Catering inquiry',
        };

        const ackOk = await enqueueSupportEmail(ackPayload, mockQueue);
        expect(ackOk).toBe(true);
        expect(mockQueue.add).toHaveBeenCalledWith(SUPPORT_ACKNOWLEDGEMENT_EMAIL_JOB, ackPayload, {
            jobId: 'support-ack-CNT-123456',
        });

        const replyPayload: ISupportReplyEmailJobData = {
            kind: 'reply',
            toEmail: 'guest@example.com',
            name: 'Guest Client',
            referenceNumber: 'CNT-123456',
            originalSubject: 'Catering inquiry',
            status: 'resolved',
            replyMessage: 'We have sent our catering quote.',
        };

        const replyOk = await enqueueSupportEmail(replyPayload, mockQueue);
        expect(replyOk).toBe(true);
        expect(mockQueue.add).toHaveBeenCalledWith(SUPPORT_REPLY_EMAIL_JOB, replyPayload, undefined);

        const failingQueue = { add: jest.fn().mockRejectedValue(new Error('Redis down')) };
        const failedOk = await enqueueSupportEmail(ackPayload, failingQueue);
        expect(failedOk).toBe(false);
    });

    test('processSupportEmailJob renders acknowledgement and reply templates and sends emails', async () => {
        (sendEmail as jest.Mock).mockResolvedValue({ messageId: 'msg-1' });

        await processSupportEmailJob({
            id: 'support-ack-CNT-123456',
            data: {
                kind: 'acknowledgement',
                toEmail: 'guest@example.com',
                name: 'Guest <Admin>',
                referenceNumber: 'CNT-123456',
                type: 'contact',
                subject: 'Partnership',
            },
        });

        const expectedAck = getSupportAcknowledgementEmailTemplate({
            name: 'Guest <Admin>',
            referenceNumber: 'CNT-123456',
            type: 'contact',
            subject: 'Partnership',
        });
        expect(expectedAck.html).toContain('Guest &lt;Admin&gt;');
        expect(sendEmail).toHaveBeenCalledWith('guest@example.com', expectedAck);

        await processSupportEmailJob({
            id: 'reply-job-2',
            data: {
                kind: 'reply',
                toEmail: 'guest@example.com',
                name: 'Guest Client',
                referenceNumber: 'CNT-123456',
                originalSubject: 'Partnership',
                status: 'resolved',
                replyMessage: 'Thank you for reaching out!',
            },
        });

        const expectedReply = getSupportReplyEmailTemplate({
            name: 'Guest Client',
            referenceNumber: 'CNT-123456',
            originalSubject: 'Partnership',
            status: 'resolved',
            replyMessage: 'Thank you for reaching out!',
        });
        expect(sendEmail).toHaveBeenCalledWith('guest@example.com', expectedReply);
    });
});
