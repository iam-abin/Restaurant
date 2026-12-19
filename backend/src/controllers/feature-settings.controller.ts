import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { HTTP_STATUS_CODE } from '../constants';
import { FeatureSettingsService, LandingShowcaseService } from '../services';
import {
    IBranchFeatureSettings,
    IJwtPayload,
    IPlatformFeatureSettings,
    LandingBannerSlotInput,
} from '../types';
import { createSuccessResponse } from '../utils';

@autoInjectable()
export class FeatureSettingsController {
    constructor(
        private readonly featureSettingsService: FeatureSettingsService,
        private readonly landingShowcaseService?: LandingShowcaseService,
    ) {}

    public getPublicPlatformFeatures = async (_req: Request, res: Response): Promise<void> => {
        const features = await this.featureSettingsService.getPlatformFeatures();
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Platform feature settings fetched successfully', features),
        );
    };

    public getPlatformFeatures = async (_req: Request, res: Response): Promise<void> => {
        const features = await this.featureSettingsService.getPlatformFeatures();
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Platform feature settings fetched successfully', features),
        );
    };

    public updatePlatformFeatures = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const features = await this.featureSettingsService.updatePlatformFeatures(
            req.body as IPlatformFeatureSettings,
            { userId: actor.userId, role: actor.role },
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Platform feature settings updated successfully', features),
        );
    };

    public getPublicBranchFeatures = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params;
        const result = await this.featureSettingsService.getEffectiveBranchFeaturesForCustomer(restaurantId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch feature settings fetched successfully', result),
        );
    };

    public getBranchFeatures = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const { restaurantId } = req.params;
        const result = await this.featureSettingsService.getBranchFeatureSettings(restaurantId, {
            userId: actor.userId,
            role: actor.role,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch feature settings fetched successfully', result),
        );
    };

    public updateBranchFeatures = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const { restaurantId } = req.params;
        const result = await this.featureSettingsService.updateBranchFeatureSettings(
            restaurantId,
            req.body as IBranchFeatureSettings,
            { userId: actor.userId, role: actor.role },
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch feature settings updated successfully', result),
        );
    };

    public resetBranchFeatures = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const { restaurantId } = req.params;
        const result = await this.featureSettingsService.resetBranchFeatureSettingsToDefault(restaurantId, {
            userId: actor.userId,
            role: actor.role,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch feature settings reset to platform defaults', result),
        );
    };

    public getPublicLandingShowcase = async (_req: Request, res: Response): Promise<void> => {
        const result = await this.landingShowcaseService!.getLandingShowcase();
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Landing showcase fetched successfully', result),
        );
    };

    public getPlatformLandingShowcase = async (_req: Request, res: Response): Promise<void> => {
        const result = await this.landingShowcaseService!.getLandingShowcase();
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Platform landing showcase fetched successfully', result),
        );
    };

    public updatePlatformLandingShowcase = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const files = (req.files as Express.Multer.File[]) || [];
        const body = req.body as {
            bannerSlots: LandingBannerSlotInput[];
            spotlightProductIds: string[];
        };
        const result = await this.landingShowcaseService!.updateLandingShowcase(body, files, {
            userId: actor.userId,
            role: actor.role,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Landing showcase updated successfully', result),
        );
    };
}
