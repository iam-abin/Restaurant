import 'reflect-metadata';
import * as utils from '../../src/utils';
import * as orderEmailQueue from '../../src/queues/orderEmail.queue';
import { processOrderReceiptEmailJob } from '../../src/workers/orderEmail.worker';
import { getOrderReceiptEmailTemplate } from '../../src/templates/orderReceiptEmail';
import { ORDER_EMAIL_QUEUE_NAME, ORDER_RECEIPT_EMAIL_JOB } from '../../src/constants';

jest.mock('../../src/utils', () => {
    const actual = jest.requireActual('../../src/utils');
    return {
        ...actual,
        sendEmail: jest.fn(),
        winstonLogError: jest.fn(),
        winstonLogInfo: jest.fn(),
    };
});

describe('BullMQ order receipt email queue, template & worker', () => {
    afterEach(() => {
        jest.clearAllMocks();
    });

    test('defines expected order email queue and job constants', () => {
        expect(ORDER_EMAIL_QUEUE_NAME).toBe('order-email');
        expect(ORDER_RECEIPT_EMAIL_JOB).toBe('order-receipt-email');
    });

    test('enqueueOrderReceiptEmail sets deterministic jobId and fails open if queue.add rejects', async () => {
        const mockQueue = { add: jest.fn().mockResolvedValue({ id: 'order-receipt-ord-1001' }) };
        const payload: orderEmailQueue.IOrderReceiptEmailJobData = {
            orderId: '507f1f77bcf86cd799439011',
            customerName: 'Abin Varghese',
            recipientEmail: 'abin@example.com',
            branchName: 'Restro Flagship',
            orderType: 'take_home',
            paymentMethod: 'stripe',
            paymentStatus: 'paid',
            totalAmount: 450,
            placedAt: '2026-12-17T10:30:00.000Z',
            items: [{ name: 'Paneer Tikka', quantity: 2, unitPrice: 225 }],
        };

        const ok = await orderEmailQueue.enqueueOrderReceiptEmail(payload, mockQueue);
        expect(ok).toBe(true);
        expect(mockQueue.add).toHaveBeenCalledWith(ORDER_RECEIPT_EMAIL_JOB, payload, {
            jobId: 'order-receipt-507f1f77bcf86cd799439011',
        });

        const failingQueue = { add: jest.fn().mockRejectedValue(new Error('Redis unavailable')) };
        const failedOk = await orderEmailQueue.enqueueOrderReceiptEmail(payload, failingQueue);
        expect(failedOk).toBe(false);
    });

    test('getOrderReceiptEmailTemplate escapes HTML and renders COD and Stripe statuses', () => {
        const codTemplate = getOrderReceiptEmailTemplate({
            orderId: '675f1f77bcf86cd79943abcd',
            customerName: 'Abin <Script>',
            branchName: 'Bistro & Grill',
            orderType: 'dine_in',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            totalAmount: 300,
            placedAt: '2026-12-17T11:00:00.000Z',
            items: [{ name: 'Veg Biryani <Hot>', quantity: 1, unitPrice: 300 }],
        });

        expect(codTemplate.emailSubject).toContain('#9943ABCD');
        expect(codTemplate.html).toContain('Abin &lt;Script&gt;');
        expect(codTemplate.html).toContain('Bistro &amp; Grill');
        expect(codTemplate.html).toContain('Veg Biryani &lt;Hot&gt;');
        expect(codTemplate.html).toContain('Dine-In');
        expect(codTemplate.html).toContain('Cash (Pay at Counter)');
        expect(codTemplate.html).toContain('Pay at Counter');
    });

    test('processOrderReceiptEmailJob sends formatted receipt email and throws if recipientEmail is missing', async () => {
        (utils.sendEmail as jest.Mock).mockResolvedValueOnce({ messageId: 'msg-order-1' });

        const jobData: orderEmailQueue.IOrderReceiptEmailJobData = {
            orderId: '675f1f77bcf86cd799439099',
            customerName: 'Abin Varghese',
            recipientEmail: 'abin@example.com',
            branchName: 'Restro Koramangala',
            paymentMethod: 'stripe',
            paymentStatus: 'paid',
            totalAmount: 199.99,
            placedAt: '2026-12-17T12:00:00.000Z',
            items: [{ name: 'Margherita Pizza', quantity: 1, unitPrice: 199.99 }],
        };

        await processOrderReceiptEmailJob({
            id: 'order-receipt-675f1f77bcf86cd799439099',
            data: jobData,
        });

        const expectedTemplate = getOrderReceiptEmailTemplate(jobData);
        expect(utils.sendEmail).toHaveBeenCalledWith('abin@example.com', expectedTemplate);

        await expect(
            processOrderReceiptEmailJob({
                id: 'job-missing-email',
                data: {
                    ...jobData,
                    recipientEmail: '',
                },
            }),
        ).rejects.toThrow(/Missing recipient email/i);
    });
});
