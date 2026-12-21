import fs from 'fs';
import path from 'path';
import { createLogger, format, Logger, transport as TransportStream, transports } from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { appConfig } from '../config/app-config';
import { NodeEnvironment } from '../types';
import { checkNodeEnvironment } from './environment-check';

const { combine, timestamp, printf } = format;

const resolveBackendRoot = (): string => {
    let currentDir = path.resolve(__dirname);
    while (currentDir !== path.dirname(currentDir)) {
        if (fs.existsSync(path.join(currentDir, 'package.json'))) {
            return currentDir;
        }
        currentDir = path.dirname(currentDir);
    }
    return process.cwd();
};

export const getLogDirectories = (): {
    logsBaseDir: string;
    errorLogsDir: string;
    appLogsDir: string;
} => {
    const baseConfigPath = appConfig.LOG_FILE_PATH || 'logs';
    const logsBaseDir = path.isAbsolute(baseConfigPath)
        ? baseConfigPath
        : path.resolve(resolveBackendRoot(), baseConfigPath);

    return {
        logsBaseDir,
        errorLogsDir: path.join(logsBaseDir, 'error-logs'),
        appLogsDir: path.join(logsBaseDir, 'app-logs'),
    };
};

// Forward-slash paths prevent backslash regex issues inside file-stream-rotator on Windows
const toPosixPath = (targetPath: string): string => targetPath.replace(/\\/g, '/');

const removeEmptyParentDir = (removedFilePath: string): void => {
    const parentDir = path.dirname(removedFilePath);
    fs.promises.rmdir(parentDir).catch(() => undefined);
};

export const buildRotateTransportOptions = (
    baseDir: string,
    prefix: 'error' | 'app',
): DailyRotateFile.DailyRotateFileTransportOptions => {
    const normalizedBaseDir = toPosixPath(baseDir);
    return {
        level: prefix === 'error' ? 'error' : 'info',
        dirname: path.posix.join(normalizedBaseDir, '%DATE%'),
        filename: `${prefix}-%DATE%.log`,
        datePattern: 'YYYY-MM-DD',
        zippedArchive: true,
        maxSize: '20m',
        maxFiles: '14d',
        auditFile: path.posix.join(normalizedBaseDir, `.${prefix}-audit.json`),
    };
};

const logFormat = printf(({ level, message, timestamp: logTimestamp }) => {
    return `${logTimestamp} [${level.toUpperCase()}]: ${message}`;
});

const excludeErrorLevel = format((info) => (info.level === 'error' ? false : info));

const isTestEnv = checkNodeEnvironment(NodeEnvironment.TEST);
const { errorLogsDir, appLogsDir } = getLogDirectories();

const errorTransports: TransportStream[] = [new transports.Console()];
const appTransports: TransportStream[] = [new transports.Console()];

if (!isTestEnv) {
    const errorRotateTransport = new DailyRotateFile(buildRotateTransportOptions(errorLogsDir, 'error'));

    const appRotateTransport = new DailyRotateFile({
        ...buildRotateTransportOptions(appLogsDir, 'app'),
        format: combine(excludeErrorLevel(), timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), logFormat),
    });

    errorRotateTransport.on('error', () => undefined);
    appRotateTransport.on('error', () => undefined);
    errorRotateTransport.on('logRemoved', removeEmptyParentDir);
    appRotateTransport.on('logRemoved', removeEmptyParentDir);

    errorTransports.push(errorRotateTransport);
    appTransports.push(appRotateTransport);
}

const errorLogger: Logger = createLogger({
    level: 'error',
    format: combine(timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), logFormat),
    transports: errorTransports,
});

const appLogger: Logger = createLogger({
    level: 'info',
    format: combine(excludeErrorLevel(), timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), logFormat),
    transports: appTransports,
});

/**
 * Extracts a concise, human-readable root cause chain (including Node fetch `cause` and `AggregateError` details).
 */
export const formatErrorReason = (err: unknown): string => {
    if (!(err instanceof Error)) return String(err);

    const parts: string[] = [err.message || err.name];
    let current: unknown = (err as Error & { cause?: unknown }).cause;
    let depth = 0;

    while (current && depth < 4) {
        const record = current as {
            code?: string;
            address?: string;
            port?: number;
            status?: number;
            message?: string;
            errors?: Array<{ code?: string; address?: string; port?: number; message?: string }>;
            cause?: unknown;
        };

        const details: string[] = [];
        if (record.code) details.push(`code=${record.code}`);
        if (record.status) details.push(`status=${record.status}`);
        if (record.address) {
            details.push(`target=${record.address}${record.port ? `:${record.port}` : ''}`);
        }
        if (record.message) details.push(record.message);

        if (Array.isArray(record.errors) && record.errors.length > 0) {
            const firstNested = record.errors[0];
            const nestedText = [
                firstNested.code,
                firstNested.address
                    ? `${firstNested.address}${firstNested.port ? `:${firstNested.port}` : ''}`
                    : '',
                firstNested.message,
            ]
                .filter(Boolean)
                .join(' ');
            if (nestedText) details.push(nestedText);
        }

        if (details.length > 0) {
            parts.push(`Cause: ${details.join(' ')}`);
        }
        current = record.cause;
        depth += 1;
    }

    return parts.join(' | ');
};

/**
 * Logs errors exclusively to console and rotating logs/error-logs/<YYYY-MM-DD>/.
 */
export const winstonLogError = (err: Error, context?: string): void => {
    if (checkNodeEnvironment(NodeEnvironment.TEST)) return;
    const prefix = context ? `[${context}] ` : '';
    const reason = formatErrorReason(err);
    const stackDetails = err.stack ? `\n${err.stack}` : '';
    errorLogger.error(`${prefix}${reason}${stackDetails}`);
};

/**
 * Logs informational application events and HTTP access logs exclusively to console and rotating logs/app-logs/<YYYY-MM-DD>/.
 */
export const winstonLogInfo = (message: string): void => {
    if (checkNodeEnvironment(NodeEnvironment.TEST)) return;
    appLogger.info(message);
};

/**
 * Logs warning events exclusively to console and rotating logs/app-logs/<YYYY-MM-DD>/.
 */
export const winstonLogWarn = (message: string): void => {
    if (checkNodeEnvironment(NodeEnvironment.TEST)) return;
    appLogger.warn(message);
};

export const winstonAppLogStream = {
    write: (message: string): void => {
        winstonLogInfo(message.trim());
    },
};
