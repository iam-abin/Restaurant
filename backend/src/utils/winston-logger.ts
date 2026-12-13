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
 * Logs errors exclusively to console and rotating logs/error-logs/<YYYY-MM-DD>/.
 */
export const winstonLogError = (err: Error, context?: string): void => {
    if (checkNodeEnvironment(NodeEnvironment.TEST)) return;
    const prefix = context ? `[${context}] ` : '';
    const stackDetails = err.stack ? `\n${err.stack}` : '';
    errorLogger.error(`${prefix}${err.message || err}${stackDetails}`);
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
