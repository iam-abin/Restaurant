import { DEFAULT_PLATFORM_FEATURES } from '../../src/constants';
import {
    assertCheckoutAndPaymentAllowed,
    normalizePlatformFeatures,
    resolveEffectiveBranchFeatures,
} from '../../src/helpers/feature-settings.helper';
import {
    areOrderSnapshotsEqual,
    assertNoClosedMenuItems,
    calculateOrderTotalAmount,
    resolveFrontendBaseUrl,
} from '../../src/helpers/order-payment.helper';
import { resolveCompanyActionDetails, sanitizeEventMetadata } from '../../src/helpers/event-log.helper';
import { BadRequestError } from '../../src/errors';

jest.mock('../../src/config/stripe', () => ({
    stripeInstance: {},
}));

describe('Backend Helpers (feature-settings, order-payment, event-log)', () => {
    test('feature-settings helper enforces global-disable precedence over branch settings', () => {
        const global = normalizePlatformFeatures({
            ...DEFAULT_PLATFORM_FEATURES,
            paymentMethods: { stripe: true, cod: false },
        });
        const resolved = resolveEffectiveBranchFeatures(global, {
            usesDefaultFeatures: false,
            featureSettings: {
                checkoutEnabled: true,
                cartEnabled: true,
                paymentMethods: { stripe: true, cod: true },
                ratingsEnabled: false,
            },
        });

        expect(resolved.effectiveFeatures.paymentMethods.cod).toBe(false);
        expect(resolved.effectiveFeatures.ratingsEnabled).toBe(false);

        expect(() => assertCheckoutAndPaymentAllowed(resolved.effectiveFeatures, 'cod')).toThrow(
            /Cash payment is currently disabled/i,
        );
        expect(() =>
            assertCheckoutAndPaymentAllowed(
                { ...resolved.effectiveFeatures, checkoutEnabled: false },
                'stripe',
            ),
        ).toThrow(BadRequestError);
    });

    test('order-payment helper calculates totals, compares snapshots, and rejects closed items', () => {
        const cartItems = [
            {
                quantity: 2,
                itemId: {
                    _id: { toString: () => 'm1' },
                    name: 'Paneer Pizza',
                    price: 300,
                    salePrice: 249.5,
                    isGlobal: true,
                    isClosed: false,
                },
            },
        ];

        expect(calculateOrderTotalAmount(cartItems as never)).toBe(499);
        expect(
            areOrderSnapshotsEqual(
                [{ menuItemId: 'm1', name: 'Paneer Pizza', menuItemPrice: 249.5, quantity: 2 }],
                [{ menuItemId: 'm1', name: 'Paneer Pizza', menuItemPrice: 249.5, quantity: 2 }],
            ),
        ).toBe(true);
        expect(() => assertNoClosedMenuItems(cartItems as never, new Set(['m1']))).toThrow(
            /Paneer Pizza is a closed item/i,
        );
        expect(resolveFrontendBaseUrl('http://localhost:5000/')).toMatch(/^https?:\/\//);
    });

    test('event-log helper redacts sensitive fields and resolves route actions', () => {
        const sanitized = sanitizeEventMetadata(
            {
                password: 'secret',
                nested: { jwtAccessToken: 'tok', safe: 'ok' },
                email: 'admin@test.com',
            },
            { id: '123' },
            {},
        );
        const payload = sanitized?.payload as Record<string, unknown>;
        expect(payload.password).toBe('[REDACTED]');
        expect((payload.nested as Record<string, unknown>).jwtAccessToken).toBe('[REDACTED]');
        expect(payload.email).toBe('admin@test.com');

        const action = resolveCompanyActionDetails(
            'PATCH',
            '/api/v1/rbac/company-users/507f1f77bcf86cd799439011/password',
            {},
            { data: { name: 'Branch Exec' } },
        );
        expect(action.actionType).toBe('COMPANY_USER_PASSWORD_UPDATED');
        expect(action.targetId).toBe('507f1f77bcf86cd799439011');
    });
});
