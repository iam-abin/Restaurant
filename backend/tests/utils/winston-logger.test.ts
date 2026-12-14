import path from 'path';
import { buildRotateTransportOptions, getLogDirectories } from '../../src/utils';

describe('winston logger directory structure & rotation', () => {
    it('places error-logs and app-logs inside backend logs directory', () => {
        const dirs = getLogDirectories();

        expect(dirs.logsBaseDir.endsWith(path.join('backend', 'logs'))).toBe(true);
        expect(dirs.errorLogsDir).toBe(path.join(dirs.logsBaseDir, 'error-logs'));
        expect(dirs.appLogsDir).toBe(path.join(dirs.logsBaseDir, 'app-logs'));
    });

    it('configures date-wise subfolders, zip archiving on daily/20m rotation, and 14d deletion', () => {
        const dirs = getLogDirectories();
        const errorOpts = buildRotateTransportOptions(dirs.errorLogsDir, 'error');
        const appOpts = buildRotateTransportOptions(dirs.appLogsDir, 'app');

        expect(errorOpts.dirname).toMatch(/\/error-logs\/%DATE%$/);
        expect(errorOpts.filename).toBe('error-%DATE%.log');
        expect(errorOpts.datePattern).toBe('YYYY-MM-DD');
        expect(errorOpts.zippedArchive).toBe(true);
        expect(errorOpts.maxSize).toBe('20m');
        expect(errorOpts.maxFiles).toBe('14d');

        expect(appOpts.dirname).toMatch(/\/app-logs\/%DATE%$/);
        expect(appOpts.filename).toBe('app-%DATE%.log');
        expect(appOpts.datePattern).toBe('YYYY-MM-DD');
        expect(appOpts.zippedArchive).toBe(true);
        expect(appOpts.maxSize).toBe('20m');
        expect(appOpts.maxFiles).toBe('14d');
    });
});
