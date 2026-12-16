import { APPLICATION_NAME, CURRENT_YEAR } from '../constants';
import { IEmailTemplate, SupportRequestStatus, SupportRequestType } from '../types';

const escapeHtml = (value: string): string =>
    value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

export const getSupportAcknowledgementEmailTemplate = (params: {
    name: string;
    referenceNumber: string;
    type: SupportRequestType;
    subject: string;
}): IEmailTemplate => {
    const safeName = escapeHtml(params.name.trim() || 'Customer');
    const safeRef = escapeHtml(params.referenceNumber);
    const safeSubject = escapeHtml(params.subject);
    const kindLabel = params.type === 'contact' ? 'Contact Us Enquiry' : 'Support Ticket';

    const html = `
        <!doctype html>
        <html lang="en">
            <head>
                <meta charset="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>${kindLabel} Received</title>
            </head>
            <body style="margin: 0; padding: 24px; background-color: #f8fafc; font-family: Arial, sans-serif; color: #0f172a;">
                <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 14px; border: 1px solid #e2e8f0; overflow: hidden;">
                    <div style="background: linear-gradient(135deg, #0f172a, #ea580c); color: #ffffff; padding: 22px 28px;">
                        <h1 style="margin: 0; font-size: 20px; font-weight: 700;">${APPLICATION_NAME} Support</h1>
                        <p style="margin: 6px 0 0; font-size: 13px; color: #fed7aa;">
                            ${kindLabel} Confirmation &middot; ${safeRef}
                        </p>
                    </div>
                    <div style="padding: 26px 28px; line-height: 1.6; font-size: 14px; color: #334155;">
                        <p style="margin-top: 0;">Hi <strong>${safeName}</strong>,</p>
                        <p>
                            We have received your ${kindLabel.toLowerCase()} with reference number
                            <strong>${safeRef}</strong>.
                        </p>
                        <div style="margin: 16px 0; padding: 14px 16px; background-color: #f8fafc; border-left: 4px solid #ea580c; border-radius: 6px;">
                            <p style="margin: 0; font-size: 12px; color: #64748b; text-transform: uppercase;">Subject</p>
                            <p style="margin: 4px 0 0; font-weight: 700; color: #0f172a;">${safeSubject}</p>
                        </div>
                        <p>
                            ${
                                params.type === 'contact'
                                    ? 'Our team will review your message and reply directly to this email address.'
                                    : 'You can track status updates and our team’s response directly in the Raise a Ticket section of your account.'
                            }
                        </p>
                        <p style="margin-bottom: 0;">
                            Regards,<br />
                            <strong>The ${APPLICATION_NAME} Team</strong>
                        </p>
                    </div>
                    <div style="padding: 14px 28px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b;">
                        &copy; ${CURRENT_YEAR} ${APPLICATION_NAME}. All rights reserved.
                    </div>
                </div>
            </body>
        </html>
    `;

    return {
        html,
        emailSubject: `[${safeRef}] We received your ${kindLabel} — ${APPLICATION_NAME}`,
    };
};

export const getSupportReplyEmailTemplate = (params: {
    name: string;
    referenceNumber: string;
    originalSubject: string;
    status: SupportRequestStatus;
    replyMessage: string;
}): IEmailTemplate => {
    const safeName = escapeHtml(params.name.trim() || 'there');
    const safeRef = escapeHtml(params.referenceNumber);
    const safeSubject = escapeHtml(params.originalSubject);
    const safeStatus = escapeHtml(params.status.replace('_', ' ').toUpperCase());
    const safeReply = escapeHtml(params.replyMessage).replace(/\n/g, '<br />');

    const html = `
        <!doctype html>
        <html lang="en">
            <head>
                <meta charset="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>Reply to ${safeRef}</title>
            </head>
            <body style="margin: 0; padding: 24px; background-color: #f8fafc; font-family: Arial, sans-serif; color: #0f172a;">
                <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 14px; border: 1px solid #e2e8f0; overflow: hidden;">
                    <div style="background: linear-gradient(135deg, #0f172a, #4f46e5); color: #ffffff; padding: 22px 28px;">
                        <h1 style="margin: 0; font-size: 20px; font-weight: 700;">Response to Your Enquiry</h1>
                        <p style="margin: 6px 0 0; font-size: 13px; color: #c7d2fe;">
                            Reference ${safeRef} &middot; Status: ${safeStatus}
                        </p>
                    </div>
                    <div style="padding: 26px 28px; line-height: 1.6; font-size: 14px; color: #334155;">
                        <p style="margin-top: 0;">Hi <strong>${safeName}</strong>,</p>
                        <p>
                            Our team has replied to your enquiry regarding <strong>${safeSubject}</strong>:
                        </p>
                        <div style="margin: 16px 0; padding: 16px; background-color: #eef2ff; border-left: 4px solid #4f46e5; border-radius: 6px; color: #1e1b4b;">
                            ${safeReply}
                        </div>
                        <p style="margin-bottom: 0;">
                            Best regards,<br />
                            <strong>${APPLICATION_NAME} Support Desk</strong>
                        </p>
                    </div>
                    <div style="padding: 14px 28px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b;">
                        &copy; ${CURRENT_YEAR} ${APPLICATION_NAME}. All rights reserved.
                    </div>
                </div>
            </body>
        </html>
    `;

    return {
        html,
        emailSubject: `Re: [${safeRef}] ${params.originalSubject} — ${APPLICATION_NAME}`,
    };
};
