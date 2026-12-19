import { APPLICATION_NAME, CURRENT_YEAR } from '../constants';
import { IEmailTemplate, OrderType, PaymentMethodType } from '../types';

export interface IOrderReceiptLineItem {
    name: string;
    quantity: number;
    unitPrice: number;
}

export interface IOrderReceiptTemplateData {
    orderId: string;
    customerName: string;
    branchName: string;
    orderType?: OrderType;
    paymentMethod: PaymentMethodType;
    paymentStatus: string;
    totalAmount: number;
    placedAt: string;
    items: IOrderReceiptLineItem[];
}

const escapeHtml = (value: string): string =>
    value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const formatCurrency = (amount: number): string =>
    `&#8377;${Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const getOrderReceiptEmailTemplate = (data: IOrderReceiptTemplateData): IEmailTemplate => {
    const shortId = `#${data.orderId.slice(-8).toUpperCase()}`;
    const safeName = escapeHtml(data.customerName.trim() || 'Customer');
    const safeBranch = escapeHtml(data.branchName.trim() || APPLICATION_NAME);
    const orderTypeLabel = data.orderType === 'dine_in' ? 'Dine-In' : 'Take-Home';
    const methodLabel =
        data.paymentMethod === 'cod'
            ? data.paymentStatus === 'paid'
                ? 'Cash (Paid at Counter)'
                : 'Cash (Pay at Counter)'
            : 'Online (Stripe)';
    const statusLabel =
        data.paymentStatus === 'paid'
            ? 'Paid'
            : data.paymentMethod === 'cod'
              ? 'Pay at Counter'
              : escapeHtml(data.paymentStatus);

    const itemRows = data.items
        .map((item) => {
            const lineTotal = item.unitPrice * item.quantity;
            return `
                <tr>
                    <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; color: #0f172a;">
                        ${escapeHtml(item.name || 'Item')}
                    </td>
                    <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; text-align: center; color: #334155;">
                        ${item.quantity}
                    </td>
                    <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; text-align: right; color: #334155;">
                        ${formatCurrency(item.unitPrice)}
                    </td>
                    <td style="padding: 10px 12px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 600; color: #0f172a;">
                        ${formatCurrency(lineTotal)}
                    </td>
                </tr>
            `;
        })
        .join('');

    const html = `
        <!doctype html>
        <html lang="en">
            <head>
                <meta charset="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>Order Receipt ${shortId}</title>
            </head>
            <body style="margin: 0; padding: 24px; background-color: #f8fafc; font-family: Arial, sans-serif; color: #0f172a;">
                <div style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 14px; border: 1px solid #e2e8f0; overflow: hidden;">
                    <div style="background: linear-gradient(135deg, #0f172a, #ea580c); color: #ffffff; padding: 24px 28px;">
                        <h1 style="margin: 0; font-size: 21px; font-weight: 700;">Order Receipt ${shortId}</h1>
                        <p style="margin: 6px 0 0; font-size: 13px; color: #fed7aa;">
                            Thank you for ordering from ${safeBranch} via ${APPLICATION_NAME}
                        </p>
                    </div>
                    <div style="padding: 24px 28px; font-size: 14px; line-height: 1.6; color: #334155;">
                        <p style="margin-top: 0;">Hi <strong>${safeName}</strong>,</p>
                        <p>Your order has been confirmed. Here is your itemized order receipt:</p>

                        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin: 16px 0; font-size: 13px;">
                            <div><strong>Order ID:</strong> ${shortId}</div>
                            <div><strong>Branch:</strong> ${safeBranch}</div>
                            <div><strong>Order Type:</strong> ${orderTypeLabel}</div>
                            <div><strong>Payment Mode:</strong> ${methodLabel} (${statusLabel})</div>
                            <div><strong>Placed At:</strong> ${escapeHtml(data.placedAt)}</div>
                        </div>

                        <table style="width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 13px;">
                            <thead>
                                <tr style="background-color: #f1f5f9; color: #475569; text-align: left;">
                                    <th style="padding: 10px 12px; border-bottom: 1px solid #cbd5e1;">Item</th>
                                    <th style="padding: 10px 12px; border-bottom: 1px solid #cbd5e1; text-align: center;">Qty</th>
                                    <th style="padding: 10px 12px; border-bottom: 1px solid #cbd5e1; text-align: right;">Price</th>
                                    <th style="padding: 10px 12px; border-bottom: 1px solid #cbd5e1; text-align: right;">Subtotal</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${itemRows}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colspan="3" style="padding: 12px; text-align: right; font-weight: 700; color: #0f172a;">
                                        Total Amount
                                    </td>
                                    <td style="padding: 12px; text-align: right; font-weight: 700; font-size: 15px; color: #ea580c;">
                                        ${formatCurrency(data.totalAmount)}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    <div style="padding: 16px 28px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b;">
                        &copy; ${CURRENT_YEAR} ${APPLICATION_NAME}. All rights reserved.
                    </div>
                </div>
            </body>
        </html>
    `;

    return {
        html,
        emailSubject: `${APPLICATION_NAME} Receipt — Order ${shortId}`,
    };
};
