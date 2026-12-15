import { APPLICATION_NAME, CURRENT_YEAR } from '../constants';
import { IEmailTemplate } from '../types';

const escapeHtml = (value: string): string =>
    value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

export const getSignupSuccessEmailTemplate = (name: string): IEmailTemplate => {
    const safeName = escapeHtml(name.trim() || 'there');

    const html = `
        <!doctype html>
        <html lang="en">
            <head>
                <meta charset="UTF-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <title>Welcome to ${APPLICATION_NAME}</title>
            </head>
            <body style="margin: 0; padding: 24px; background-color: #f8fafc; font-family: Arial, sans-serif; color: #0f172a;">
                <div style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 14px; border: 1px solid #e2e8f0; overflow: hidden;">
                    <div style="background: linear-gradient(135deg, #0f172a, #ea580c); color: #ffffff; padding: 24px 28px;">
                        <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Welcome to ${APPLICATION_NAME}</h1>
                        <p style="margin: 6px 0 0; font-size: 13px; color: #fed7aa;">
                            Your account is ready to order
                        </p>
                    </div>
                    <div style="padding: 28px; line-height: 1.6; font-size: 15px; color: #334155;">
                        <p style="margin-top: 0;">Hi <strong>${safeName}</strong>,</p>
                        <p>
                            Your signup with Google on <strong>${APPLICATION_NAME}</strong> was successful! Your
                            account is verified and ready to explore branches, customize your basket, and place
                            self-service orders.
                        </p>
                        <p style="margin-bottom: 0;">
                            Bon app&eacute;tit,<br />
                            <strong>The ${APPLICATION_NAME} Team</strong>
                        </p>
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
        emailSubject: `Welcome to ${APPLICATION_NAME} — Signup Successful!`,
    };
};
