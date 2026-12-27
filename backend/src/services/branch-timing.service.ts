import { autoInjectable } from 'tsyringe';
import { IBranchTimingInfo, IDayTiming, UserRole } from '../types';
import { PlatformTimingRepository, RestaurantRepository } from '../database/repositories';
import { ForbiddenError, NotFoundError } from '../errors';
import { DEFAULT_WEEKLY_TIMING } from '../constants';
import { invalidateRestaurantCache } from '../helpers/cache.helper';
import { normalizeWeeklyTiming, resolveBranchTimingInfo } from '../helpers/branch-timing.helper';

export interface ITimingActor {
    userId: string;
    role: UserRole | string;
}

@autoInjectable()
export class BranchTimingService {
    constructor(
        private readonly platformTimingRepository: PlatformTimingRepository,
        private readonly restaurantRepository: RestaurantRepository,
    ) {}

    private assertTimingEditorAuthorized = async (
        restaurantId: string,
        actor: ITimingActor,
    ): Promise<void> => {
        if (actor.role === UserRole.SUPER_ADMIN) {
            const branch = await this.restaurantRepository.findRestaurantById(restaurantId);
            if (!branch) throw new NotFoundError('Branch not found');
            return;
        }

        if (actor.role !== UserRole.BRANCH_ADMIN) {
            throw new ForbiddenError('Only superAdmin and branchAdmin can modify branch timings or holidays');
        }

        const branch = await this.restaurantRepository.findRestaurantById(restaurantId);
        if (!branch) throw new NotFoundError('Branch not found');

        const actorBranch = await this.restaurantRepository.findRestaurantForCompanyUser(actor.userId);
        if (!actorBranch || actorBranch._id.toString() !== restaurantId) {
            throw new ForbiddenError('You can only modify timings and holidays for your assigned branch');
        }
    };

    public getDefaultTiming = async (): Promise<{ weeklyTiming: IDayTiming[] }> => {
        const doc = await this.platformTimingRepository.getDefaultTiming();
        return {
            weeklyTiming: normalizeWeeklyTiming(doc?.weeklyTiming, DEFAULT_WEEKLY_TIMING),
        };
    };

    public updateDefaultTiming = async (
        weeklyTiming: IDayTiming[],
        actor: ITimingActor,
    ): Promise<{ weeklyTiming: IDayTiming[] }> => {
        if (actor.role !== UserRole.SUPER_ADMIN) {
            throw new ForbiddenError('Only superAdmin can modify default branch timings');
        }

        const normalized = normalizeWeeklyTiming(weeklyTiming, DEFAULT_WEEKLY_TIMING);
        const updated = await this.platformTimingRepository.upsertDefaultTiming(normalized, actor.userId);
        await invalidateRestaurantCache();
        return {
            weeklyTiming: normalizeWeeklyTiming(updated?.weeklyTiming, normalized),
        };
    };

    public getBranchTiming = async (restaurantId: string): Promise<IBranchTimingInfo> => {
        const [branch, defaultConfig] = await Promise.all([
            this.restaurantRepository.findRestaurantById(restaurantId),
            this.getDefaultTiming(),
        ]);
        if (!branch) throw new NotFoundError('Branch not found');

        return resolveBranchTimingInfo(branch, defaultConfig.weeklyTiming);
    };

    public updateBranchTiming = async (params: {
        restaurantId: string;
        weeklyTiming: IDayTiming[];
        actor: ITimingActor;
    }): Promise<IBranchTimingInfo> => {
        await this.assertTimingEditorAuthorized(params.restaurantId, params.actor);

        const defaultConfig = await this.getDefaultTiming();
        const normalized = normalizeWeeklyTiming(params.weeklyTiming, defaultConfig.weeklyTiming);

        const updatedBranch = await this.restaurantRepository.updateBranchTiming(
            params.restaurantId,
            normalized,
            false,
        );
        if (!updatedBranch) throw new NotFoundError('Branch not found');

        await invalidateRestaurantCache(params.restaurantId);
        return resolveBranchTimingInfo(updatedBranch, defaultConfig.weeklyTiming);
    };

    public resetBranchTimingToDefault = async (params: {
        restaurantId: string;
        actor: ITimingActor;
    }): Promise<IBranchTimingInfo> => {
        await this.assertTimingEditorAuthorized(params.restaurantId, params.actor);

        const defaultConfig = await this.getDefaultTiming();
        const updatedBranch = await this.restaurantRepository.updateBranchTiming(
            params.restaurantId,
            [],
            true,
        );
        if (!updatedBranch) throw new NotFoundError('Branch not found');

        await invalidateRestaurantCache(params.restaurantId);
        return resolveBranchTimingInfo(updatedBranch, defaultConfig.weeklyTiming);
    };

    public markBranchHoliday = async (params: {
        restaurantId: string;
        date: string;
        reason: string;
        actor: ITimingActor;
    }): Promise<IBranchTimingInfo> => {
        await this.assertTimingEditorAuthorized(params.restaurantId, params.actor);

        const [updatedBranch, defaultConfig] = await Promise.all([
            this.restaurantRepository.upsertBranchHoliday(params.restaurantId, {
                date: params.date,
                reason: params.reason.trim(),
                createdBy: params.actor.userId,
                createdAt: new Date(),
            }),
            this.getDefaultTiming(),
        ]);
        if (!updatedBranch) throw new NotFoundError('Branch not found');

        await invalidateRestaurantCache(params.restaurantId);
        return resolveBranchTimingInfo(updatedBranch, defaultConfig.weeklyTiming);
    };

    public removeBranchHoliday = async (params: {
        restaurantId: string;
        date: string;
        actor: ITimingActor;
    }): Promise<IBranchTimingInfo> => {
        await this.assertTimingEditorAuthorized(params.restaurantId, params.actor);

        const [updatedBranch, defaultConfig] = await Promise.all([
            this.restaurantRepository.removeBranchHoliday(params.restaurantId, params.date),
            this.getDefaultTiming(),
        ]);
        if (!updatedBranch) throw new NotFoundError('Branch not found');

        await invalidateRestaurantCache(params.restaurantId);
        return resolveBranchTimingInfo(updatedBranch, defaultConfig.weeklyTiming);
    };
}
