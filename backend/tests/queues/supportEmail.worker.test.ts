import 'reflect-metadata';
import * as utils from '../../src/utils';
import * as supportEmailQueue from '../../src/queues/supportEmail.queue';
import { processSupportEmailJob } from '../../src/workers/supportEmail.worker';
import {
    getSupportAcknowledgementEmailTemplate,
    getSupportReplyEmailTemplate,
} from '../../src/templates/supportEmail';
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

        const ackPayload: supportEmailQueue.ISupportAcknowledgementEmailJobData = {
            kind: 'acknowledgement',
            toEmail: 'guest@example.com',
            name: 'Guest Client',
            referenceNumber: 'CNT-123456',
            type: 'contact',
            subject: 'Catering inquiry',
        };

        const ackOk = await supportEmailQueue.enqueueSupportEmail(ackPayload, mockQueue);
        expect(ackOk).toBe(true);
        expect(mockQueue.add).toHaveBeenCalledWith(SUPPORT_ACKNOWLEDGEMENT_EMAIL_JOB, ackPayload, {
            jobId: 'support-ack-CNT-123456',
        });

        const replyPayload: supportEmailQueue.ISupportReplyEmailJobData = {
            kind: 'reply',
            toEmail: 'guest@example.com',
            name: 'Guest Client',
            referenceNumber: 'CNT-123456',
            originalSubject: 'Catering inquiry',
            status: 'resolved',
            replyMessage: 'We have sent our catering quote.',
        };

        const replyOk = await supportEmailQueue.enqueueSupportEmail(replyPayload, mockQueue);
        expect(replyOk).toBe(true);
        expect(mockQueue.add).toHaveBeenCalledWith(SUPPORT_REPLY_EMAIL_JOB, replyPayload, undefined);

        const failingQueue = { add: jest.fn().mockRejectedValue(new Error('Redis down')) };
        const failedOk = await supportEmailQueue.enqueueSupportEmail(ackPayload, failingQueue);
        expect(failedOk).toBe(false);
    });

    test('processSupportEmailJob renders acknowledgement and reply templates and sends emails', async () => {
        (utils.sendEmail as jest.Mock).mockResolvedValue({ messageId: 'msg-1' });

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
        expect(utils.sendEmail).toHaveBeenCalledWith('guest@example.com', expectedAck);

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
        expect(utils.sendEmail).toHaveBeenCalledWith('guest@example.com', expectedReply);
    });
});
