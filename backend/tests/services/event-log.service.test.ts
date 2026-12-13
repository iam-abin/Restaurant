import 'reflect-metadata';
import {
    EventLogService,
    resolveCompanyActionDetails,
    sanitizeEventMetadata,
} from '../../src/services/event-log.service';
import { UserRole } from '../../src/types';

describe('EventLogService & helpers', () => {
    test('resolveCompanyActionDetails classifies toggle ON/OFF states explicitly', () => {
        expect(
            resolveCompanyActionDetails(
                'PATCH',
                '/api/v1/menu/close-open/64a123',
                {},
                { data: { name: 'Margherita Pizza', isClosed: true } },
            ),
        ).toEqual({
            actionType: 'MENU_ITEM_CLOSED',
            resource: 'menu',
            targetId: '64a123',
            label: 'Toggled menu item "Margherita Pizza" OFF (closed)',
        });

        expect(
            resolveCompanyActionDetails(
                'PATCH',
                '/api/v1/menu/close-open/64a123',
                {},
                { data: { name: 'Margherita Pizza', isClosed: false } },
            ),
        ).toEqual({
            actionType: 'MENU_ITEM_OPENED',
            resource: 'menu',
            targetId: '64a123',
            label: 'Toggled menu item "Margherita Pizza" ON (available)',
        });

        expect(
            resolveCompanyActionDetails(
                'PATCH',
                '/api/v1/menu/admin/products/64a123/toggle-status',
                {},
                { data: { name: 'McBurger', globalDisabled: true } },
            ),
        ).toEqual({
            actionType: 'GLOBAL_PRODUCT_DISABLED',
            resource: 'global_product',
            targetId: '64a123',
            label: 'Toggled global product "McBurger" OFF (disabled)',
        });

        expect(
            resolveCompanyActionDetails(
                'PATCH',
                '/api/v1/restaurant/branches/64a999/block',
                {},
                { data: { name: 'Downtown', isBlocked: false } },
            ),
        ).toEqual({
            actionType: 'BRANCH_UNBLOCKED',
            resource: 'branch',
            targetId: '64a999',
            label: 'Unblocked branch "Downtown"',
        });
    });

    test('sanitizeEventMetadata redacts sensitive keys and long base64 data URIs', () => {
        const sanitized = sanitizeEventMetadata(
            {
                name: 'Branch Admin 1',
                password: 'super-secret-password',
                image: 'data:image/png;base64,' + 'A'.repeat(150),
                otp: '123456',
            },
            { userId: 'u-123' },
            {},
        );

        expect(sanitized).toEqual({
            params: { userId: 'u-123' },
            payload: {
                name: 'Branch Admin 1',
                password: '[REDACTED]',
                image: '[REDACTED]',
                otp: '[REDACTED]',
            },
        });
    });

    test('recordHttpAction persists company action log with explicit toggle description', async () => {
        const eventLogRepository = {
            createEventLog: jest.fn().mockResolvedValue({ _id: 'ev-1' }),
            findEventLogs: jest.fn(),
            ensureCollection: jest.fn(),
        };
        const service = new EventLogService(eventLogRepository as never);

        await service.recordHttpAction({
            userId: '507f1f77bcf86cd799439011',
            userName: 'Branch Lead',
            userEmail: 'lead@restro.com',
            userRole: UserRole.BRANCH_ADMIN,
            branchId: '507f1f77bcf86cd799439022',
            method: 'PATCH',
            path: '/api/v1/menu/close-open/507f1f77bcf86cd799439033',
            statusCode: 200,
            outcome: 'success',
            responseBody: {
                data: {
                    name: 'Crispy Fries',
                    isClosed: true,
                },
            },
            ipAddress: '127.0.0.1',
        });

        expect(eventLogRepository.createEventLog).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: '507f1f77bcf86cd799439011',
                userName: 'Branch Lead',
                userRole: UserRole.BRANCH_ADMIN,
                branchId: '507f1f77bcf86cd799439022',
                actionType: 'MENU_ITEM_CLOSED',
                description: 'Toggled menu item "Crispy Fries" OFF (closed)',
                resource: 'menu',
                targetId: '507f1f77bcf86cd799439033',
                outcome: 'success',
            }),
        );
    });
});
