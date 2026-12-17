import { getCurrentYear } from '../../src/utils/date';
import { omitDocFields } from '../../src/utils/mongo-doc';
import { computeEffectivePermissions, toRbacUserSummary } from '../../src/utils/rbac';
import { verifyGoogleCredentialToken } from '../../src/utils/google-token';
import makeApiCall from '../../src/utils/apiCall';
import { UserRole } from '../../src/types';

jest.mock('../../src/utils/apiCall', () => jest.fn());

describe('Additional Utils (date, mongo-doc, rbac, google-token)', () => {
    test('getCurrentYear returns current UTC year', () => {
        expect(getCurrentYear()).toBe(new Date().getUTCFullYear());
    });

    test('omitDocFields strips __v and password in place', () => {
        const ret: Record<string, unknown> = {
            _id: 'u1',
            name: 'Alice',
            password: 'hashed-password',
            __v: 0,
        };
        omitDocFields({}, ret);
        expect(ret.__v).toBeUndefined();
        expect(ret.password).toBeUndefined();
        expect(ret.name).toBe('Alice');
    });

    test('rbac utils compute allow/deny overrides and map user summaries', () => {
        const effective = computeEffectivePermissions(
            ['order:read', 'menu:update'],
            [
                { permissionName: 'menu:update', effect: 'deny' },
                { permissionName: 'blog:read', effect: 'allow' },
            ],
        );
        expect(effective).toEqual(['blog:read', 'order:read']);

        const summary = toRbacUserSummary(
            {
                _id: { toString: () => 'u-1' },
                name: 'Staff',
                email: 'staff@example.com',
                role: UserRole.BRANCH_EXECUTIVE,
                isBlocked: false,
                isVerified: true,
            },
            'company',
        );
        expect(summary).toMatchObject({ _id: 'u-1', userType: 'company', role: 'branchExecutive' });
    });

    test('verifyGoogleCredentialToken forwards token and extracts decoded fields', async () => {
        (makeApiCall as jest.Mock).mockResolvedValueOnce({
            sub: 'sub-1',
            name: 'Google User',
            email: 'g@example.com',
            picture: 'https://img.test/p.png',
            iat: 100,
            exp: 200,
            email_verified: true,
        });

        const decoded = await verifyGoogleCredentialToken('cred-123');
        expect(decoded).toEqual({
            sub: 'sub-1',
            name: 'Google User',
            email: 'g@example.com',
            picture: 'https://img.test/p.png',
            iat: 100,
            exp: 200,
            email_verified: true,
        });
    });
});
