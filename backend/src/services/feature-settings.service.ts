import { autoInjectable } from 'tsyringe';
import {
    IBranchFeatureSettings,
    IBranchFeatureSettingsResponse,
    IPlatformFeatureSettings,
    UserRole,
} from '../types';
import { PlatformSettingsRepository, RestaurantRepository } from '../database/repositories';
import { IRestaurantDocument } from '../database/models';
import { ForbiddenError, NotFoundError } from '../errors';
import { DEFAULT_PLATFORM_FEATURES } from '../constants';
import {
    normalizeBranchFeatures,
    normalizePlatformFeatures,
    pickBranchFeatures,
    resolveEffectiveBranchFeatures,
} from '../helpers/feature-settings.helper';

export interface ISettingsActor {
    userId: string;
    role: UserRole | string;
}

@autoInjectable()
export class FeatureSettingsService {
    constructor(
        private readonly platformSettingsRepository: PlatformSettingsRepository,
        private readonly restaurantRepository: RestaurantRepository,
    ) {}

    private assertBranchSettingsAuthorized = async (
        restaurantId: string,
        actor: ISettingsActor,
    ): Promise<IRestaurantDocument> => {
        const branch = await this.restaurantRepository.findRestaurantById(restaurantId);
        if (!branch) throw new NotFoundError('Branch not found');

        if (actor.role === UserRole.SUPER_ADMIN) {
            return branch;
        }

        if (actor.role !== UserRole.BRANCH_ADMIN) {
            throw new ForbiddenError('Only superAdmin and branchAdmin can manage branch settings');
        }

        const actorBranch = await this.restaurantRepository.findRestaurantForCompanyUser(actor.userId);
        if (!actorBranch || actorBranch._id.toString() !== restaurantId) {
            throw new ForbiddenError('You can only manage settings for your assigned branch');
        }

        return branch;
    };

    public getPlatformFeatures = async (): Promise<IPlatformFeatureSettings> => {
        const doc = await this.platformSettingsRepository.getSettings();
        return normalizePlatformFeatures(doc?.features);
    };

    public updatePlatformFeatures = async (
        features: IPlatformFeatureSettings,
        actor: ISettingsActor,
    ): Promise<IPlatformFeatureSettings> => {
        if (actor.role !== UserRole.SUPER_ADMIN) {
            throw new ForbiddenError('Only superAdmin can modify global platform settings');
        }

        const normalized = normalizePlatformFeatures(features);
        const updated = await this.platformSettingsRepository.upsertSettings(normalized, actor.userId);
        return normalizePlatformFeatures(updated?.features ?? DEFAULT_PLATFORM_FEATURES);
    };

    public getEffectiveBranchFeaturesForCustomer = async (
        restaurantId: string,
    ): Promise<IBranchFeatureSettingsResponse> => {
        const [globalFeatures, branch] = await Promise.all([
            this.getPlatformFeatures(),
            this.restaurantRepository.findRestaurantById(restaurantId),
        ]);
        if (!branch) throw new NotFoundError('Branch not found');

        const resolved = resolveEffectiveBranchFeatures(globalFeatures, branch);
        return {
            restaurantId: branch._id.toString(),
            branchName: branch.name,
            usesDefaultFeatures: resolved.usesDefaultFeatures,
            globalFeatures,
            branchFeatures: resolved.branchFeatures,
            effectiveFeatures: resolved.effectiveFeatures,
        };
    };

    public getBranchFeatureSettings = async (
        restaurantId: string,
        actor: ISettingsActor,
    ): Promise<IBranchFeatureSettingsResponse> => {
        const [globalFeatures, branch] = await Promise.all([
            this.getPlatformFeatures(),
            this.assertBranchSettingsAuthorized(restaurantId, actor),
        ]);

        const resolved = resolveEffectiveBranchFeatures(globalFeatures, branch);
        return {
            restaurantId: branch._id.toString(),
            branchName: branch.name,
            usesDefaultFeatures: resolved.usesDefaultFeatures,
            globalFeatures,
            branchFeatures: resolved.branchFeatures,
            effectiveFeatures: resolved.effectiveFeatures,
        };
    };

    public updateBranchFeatureSettings = async (
        restaurantId: string,
        branchFeaturesInput: IBranchFeatureSettings,
        actor: ISettingsActor,
    ): Promise<IBranchFeatureSettingsResponse> => {
        const [globalFeatures] = await Promise.all([
            this.getPlatformFeatures(),
            this.assertBranchSettingsAuthorized(restaurantId, actor),
        ]);

        const normalized = normalizeBranchFeatures(branchFeaturesInput, pickBranchFeatures(globalFeatures));
        const updated = await this.platformSettingsRepository.updateBranchFeatureSettings(
            restaurantId,
            normalized,
            false,
        );
        if (!updated) throw new NotFoundError('Branch not found');

        const resolved = resolveEffectiveBranchFeatures(globalFeatures, updated);
        return {
            restaurantId: updated._id.toString(),
            branchName: updated.name,
            usesDefaultFeatures: resolved.usesDefaultFeatures,
            globalFeatures,
            branchFeatures: resolved.branchFeatures,
            effectiveFeatures: resolved.effectiveFeatures,
        };
    };

    public resetBranchFeatureSettingsToDefault = async (
        restaurantId: string,
        actor: ISettingsActor,
    ): Promise<IBranchFeatureSettingsResponse> => {
        const [globalFeatures] = await Promise.all([
            this.getPlatformFeatures(),
            this.assertBranchSettingsAuthorized(restaurantId, actor),
        ]);

        const defaults = pickBranchFeatures(globalFeatures);
        const updated = await this.platformSettingsRepository.updateBranchFeatureSettings(
            restaurantId,
            defaults,
            true,
        );
        if (!updated) throw new NotFoundError('Branch not found');

        const resolved = resolveEffectiveBranchFeatures(globalFeatures, updated);
        return {
            restaurantId: updated._id.toString(),
            branchName: updated.name,
            usesDefaultFeatures: resolved.usesDefaultFeatures,
            globalFeatures,
            branchFeatures: resolved.branchFeatures,
            effectiveFeatures: resolved.effectiveFeatures,
        };
    };
}
