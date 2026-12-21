import 'reflect-metadata';
import { DEFAULT_WEEKLY_TIMING } from '../../src/constants';
import { ForbiddenError } from '../../src/errors';
import { BranchTimingService } from '../../src/services/branch-timing.service';
import { getLocalDateString } from '../../src/helpers/branch-timing.helper';
import { DAYS_OF_WEEK, IDayTiming, UserRole } from '../../src/types';
import { markBranchHolidaySchema, weeklyTimingBodySchema } from '../../src/validations';

const buildWeekly = (openTime: string, closeTime: string, closedDays: string[] = []): IDayTiming[] =>
    DAYS_OF_WEEK.map((day) => ({
        day,
        isOpen: !closedDays.includes(day),
        openTime,
        closeTime,
    }));

describe('BranchTimingService & Timing Validations', () => {
    const createMocks = () => {
        const platformTimingRepository = {
            getDefaultTiming: jest.fn(),
            upsertDefaultTiming: jest.fn(),
        };
        const restaurantRepository = {
            findRestaurantById: jest.fn(),
            findRestaurantForCompanyUser: jest.fn(),
            updateBranchTiming: jest.fn(),
            upsertBranchHoliday: jest.fn(),
            removeBranchHoliday: jest.fn(),
        };

        const service = new BranchTimingService(
            platformTimingRepository as never,
            restaurantRepository as never,
        );

        return { service, platformTimingRepository, restaurantRepository };
    };

    test('only superAdmin can update platform default timing', async () => {
        const { service, platformTimingRepository } = createMocks();
        const weekly = buildWeekly('08:30', '23:00', ['sunday']);

        await expect(
            service.updateDefaultTiming(weekly, { userId: 'ba-1', role: UserRole.BRANCH_ADMIN }),
        ).rejects.toThrow(ForbiddenError);

        await expect(
            service.updateDefaultTiming(weekly, { userId: 'adm-1', role: UserRole.ADMIN }),
        ).rejects.toThrow(ForbiddenError);

        platformTimingRepository.upsertDefaultTiming.mockResolvedValueOnce({ weeklyTiming: weekly });
        const updated = await service.updateDefaultTiming(weekly, {
            userId: 'sa-1',
            role: UserRole.SUPER_ADMIN,
        });

        expect(updated.weeklyTiming).toEqual(weekly);
        expect(platformTimingRepository.upsertDefaultTiming).toHaveBeenCalledWith(weekly, 'sa-1');
    });

    test('branches with usesDefaultTiming inherit default timing and custom branches reset back to default', async () => {
        const { service, platformTimingRepository, restaurantRepository } = createMocks();
        const defaultWeekly = buildWeekly('10:00', '21:00');
        const customWeekly = buildWeekly('07:00', '19:00', ['monday']);

        platformTimingRepository.getDefaultTiming.mockResolvedValue({ weeklyTiming: defaultWeekly });
        restaurantRepository.findRestaurantById.mockResolvedValue({
            _id: 'branch-1',
            usesDefaultTiming: true,
            weeklyTiming: [],
            holidays: [],
        });

        const inherited = await service.getBranchTiming('branch-1');
        expect(inherited.usesDefaultTiming).toBe(true);
        expect(inherited.weeklyTiming).toEqual(defaultWeekly);

        // Branch admin updates own branch timing
        restaurantRepository.findRestaurantForCompanyUser.mockResolvedValue({ _id: 'branch-1' });
        restaurantRepository.updateBranchTiming.mockResolvedValueOnce({
            _id: 'branch-1',
            usesDefaultTiming: false,
            weeklyTiming: customWeekly,
            holidays: [],
        });

        const customized = await service.updateBranchTiming({
            restaurantId: 'branch-1',
            weeklyTiming: customWeekly,
            actor: { userId: 'ba-1', role: UserRole.BRANCH_ADMIN },
        });
        expect(customized.usesDefaultTiming).toBe(false);
        expect(customized.weeklyTiming).toEqual(customWeekly);

        // Reset back to SuperAdmin default
        restaurantRepository.updateBranchTiming.mockResolvedValueOnce({
            _id: 'branch-1',
            usesDefaultTiming: true,
            weeklyTiming: [],
            holidays: [],
        });
        const reset = await service.resetBranchTimingToDefault({
            restaurantId: 'branch-1',
            actor: { userId: 'ba-1', role: UserRole.BRANCH_ADMIN },
        });
        expect(reset.usesDefaultTiming).toBe(true);
        expect(reset.weeklyTiming).toEqual(defaultWeekly);
    });

    test('blocks admin, branchExecutive, and cross-branch branchAdmin from modifying branch timings or holidays', async () => {
        const { service, restaurantRepository } = createMocks();
        const weekly = [...DEFAULT_WEEKLY_TIMING];

        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'branch-1' });

        await expect(
            service.updateBranchTiming({
                restaurantId: 'branch-1',
                weeklyTiming: weekly,
                actor: { userId: 'adm-1', role: UserRole.ADMIN },
            }),
        ).rejects.toThrow(ForbiddenError);

        await expect(
            service.markBranchHoliday({
                restaurantId: 'branch-1',
                date: getLocalDateString(),
                reason: 'Festival',
                actor: { userId: 'exec-1', role: UserRole.BRANCH_EXECUTIVE },
            }),
        ).rejects.toThrow(ForbiddenError);

        restaurantRepository.findRestaurantForCompanyUser.mockResolvedValue({ _id: 'branch-2' });
        await expect(
            service.resetBranchTimingToDefault({
                restaurantId: 'branch-1',
                actor: { userId: 'ba-2', role: UserRole.BRANCH_ADMIN },
            }),
        ).rejects.toThrow(ForbiddenError);
    });

    test('markBranchHoliday and removeBranchHoliday resolve todayHoliday and isOpenToday', async () => {
        const { service, platformTimingRepository, restaurantRepository } = createMocks();
        const today = getLocalDateString();

        platformTimingRepository.getDefaultTiming.mockResolvedValue(null);
        restaurantRepository.findRestaurantById.mockResolvedValue({ _id: 'branch-1' });
        restaurantRepository.upsertBranchHoliday.mockResolvedValueOnce({
            _id: 'branch-1',
            usesDefaultTiming: true,
            weeklyTiming: [],
            holidays: [{ date: today, reason: 'Annual Maintenance' }],
        });

        const marked = await service.markBranchHoliday({
            restaurantId: 'branch-1',
            date: today,
            reason: 'Annual Maintenance',
            actor: { userId: 'sa-1', role: UserRole.SUPER_ADMIN },
        });
        expect(marked.todayHoliday).toEqual({ date: today, reason: 'Annual Maintenance' });
        expect(marked.isOpenToday).toBe(false);

        restaurantRepository.removeBranchHoliday.mockResolvedValueOnce({
            _id: 'branch-1',
            usesDefaultTiming: true,
            weeklyTiming: [],
            holidays: [],
        });
        const cleared = await service.removeBranchHoliday({
            restaurantId: 'branch-1',
            date: today,
            actor: { userId: 'sa-1', role: UserRole.SUPER_ADMIN },
        });
        expect(cleared.todayHoliday).toBeNull();
        expect(cleared.isOpenToday).toBe(true);
    });

    test('Zod schemas enforce 7 unique days, valid time order, valid calendar dates, and holiday reason', () => {
        expect(weeklyTimingBodySchema.safeParse({ weeklyTiming: DEFAULT_WEEKLY_TIMING }).success).toBe(true);

        const badOrder = DEFAULT_WEEKLY_TIMING.map((item) => {
            return item.day === 'monday' ? { ...item, openTime: '22:00', closeTime: '09:00' } : item;
        });
        expect(weeklyTimingBodySchema.safeParse({ weeklyTiming: badOrder }).success).toBe(false);
        expect(
            weeklyTimingBodySchema.safeParse({ weeklyTiming: DEFAULT_WEEKLY_TIMING.slice(0, 6) }).success,
        ).toBe(false);

        expect(markBranchHolidaySchema.safeParse({ date: '2026-12-25', reason: 'Christmas' }).success).toBe(
            true,
        );
        expect(
            markBranchHolidaySchema.safeParse({ date: '2026-02-30', reason: 'Invalid date' }).success,
        ).toBe(false);
        expect(markBranchHolidaySchema.safeParse({ date: '2026-12-25', reason: ' ' }).success).toBe(false);
    });
});
