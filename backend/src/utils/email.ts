import nodemailer from 'nodemailer';
import SMTPTransport from 'nodemailer/lib/smtp-transport';
import { appConfig } from '../config/app-config';
import { IEmailTemplate } from '../types';
import { APPLICATION_NAME } from '../constants';
import { InternalServerError } from '../errors';
import { winstonLogError } from './winston-logger';

// SMTP Transporter instance (reused for multiple emails)
const transporter = nodemailer.createTransport({
    service: 'gmail',
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
        user: appConfig.EMAIL_USER,
        pass: appConfig.EMAIL_PASSWORD,
    },
    connectionTimeout: 10000,
});

/**
 * Sends an email using the provided template.
 * Logs raw SMTP/provider failures internally and exposes only a safe error message to callers.
 */
export const sendEmail = async (
    toEmail: string,
    template: IEmailTemplate,
): Promise<SMTPTransport.SentMessageInfo> => {
    const mailOptions = {
        from: `${APPLICATION_NAME} ${appConfig.EMAIL_USER}`,
        to: toEmail,
        subject: template.emailSubject,
        html: template.html,
    };

    try {
        const info = await transporter.sendMail(mailOptions);
        return info;
    } catch (error: unknown) {
        const err = error instanceof Error ? error : new Error(String(error));
        winstonLogError(err, `Email delivery failed to=${toEmail} subject="${template.emailSubject}"`);
        throw new InternalServerError('Unable to send email at the moment. Please try again later.');
    }
};
