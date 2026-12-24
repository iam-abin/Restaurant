import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { createSuccessResponse } from '../utils';
import { IRestaurantDocument } from '../database/models';
import { BranchService, BranchTimingService, RestaurantService } from '../services';
import {
    IBranchCreateInput,
    IBranchUpdateInput,
    IDayTiming,
    IJwtPayload,
    IRestaurantResult,
    IRestaurantsData,
    IRestaurantUpdate,
    IRestaurantWithCuisines,
    ISearchRestaurantData,
    Pagination,
    RestaurantId,
    SearchFilterData,
    SearchQueryParams,
    UserRole,
} from '../types';
import { DEFAULT_LIMIT_VALUE, DEFAULT_PAGE_VALUE, HTTP_STATUS_CODE } from '../constants';

@autoInjectable()
export class RestaurantController {
    constructor(
        private readonly restaurantService: RestaurantService,
        private readonly branchService: BranchService,
        private readonly branchTimingService: BranchTimingService,
    ) {}

    public editRestaurant = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.currentUser as IJwtPayload;
        const file: Express.Multer.File = req.file!;
        const restaurants: IRestaurantDocument | null = await this.restaurantService.updateRestaurant(
            userId,
            req.body as IRestaurantUpdate,
            file,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Restaurant updated successfully', restaurants),
        );
    };

    public getMyRestaurant = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.currentUser as IJwtPayload;
        const restaurant: IRestaurantWithCuisines = await this.restaurantService.getMyRestaurant(userId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Your restaurant fetched successfully', restaurant),
        );
    };

    public getARestaurant = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const { userId } = req.currentUser as IJwtPayload;
        const restaurant: IRestaurantResult | null = await this.restaurantService.getARestaurant(
            restaurantId,
            userId,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Restaurant fetched successfully', restaurant),
        );
    };

    public getRestaurants = async (req: Request, res: Response): Promise<void> => {
        const { page = DEFAULT_PAGE_VALUE, limit = DEFAULT_LIMIT_VALUE } = req.query as Pagination;
        const restaurantsData: IRestaurantsData = await this.restaurantService.getRestaurants(
            page as number,
            limit as number,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Restaurants fetched successfully', restaurantsData),
        );
    };

    public searchRestaurant = async (req: Request, res: Response): Promise<void> => {
        const {
            searchText,
            page = DEFAULT_PAGE_VALUE,
            limit = DEFAULT_LIMIT_VALUE,
        } = req.query as SearchQueryParams;
        const profilesData: ISearchRestaurantData = await this.restaurantService.searchRestaurantByName(
            searchText as string,
            page as number,
            limit as number,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('User Profiles fetched successfully', profilesData),
        );
    };

    public searchFilterRestaurant = async (req: Request, res: Response): Promise<void> => {
        const searchText: string = (req.query.searchText as string) || ''; // From home page search bar
        const searchQuery: string = (req.query.searchQuery as string) || ''; // From search page search bar
        const selectedCuisines: string = (req.query.selectedCuisines as string) || ''; // From filter area
        const { page = DEFAULT_PAGE_VALUE, limit = DEFAULT_LIMIT_VALUE } = req.query as Pagination;
        const restaurant: SearchFilterData = await this.restaurantService.searchFilterRestaurant({
            searchText,
            searchQuery,
            selectedCuisines,
            page: page as number,
            limit: limit as number,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Searched restaurants fetched successfully', restaurant),
        );
    };

    public getBranches = async (req: Request, res: Response): Promise<void> => {
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const status =
            req.query.status === 'active' || req.query.status === 'blocked'
                ? (req.query.status as 'active' | 'blocked')
                : undefined;

        const data = await this.branchService.getBranchesPaginated({
            page,
            limit,
            search,
            status,
        });
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Branches fetched successfully', data));
    };

    public createBranch = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.currentUser as IJwtPayload;
        const branch = await this.branchService.createBranch(
            req.body as IBranchCreateInput,
            userId,
            req.file,
        );
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse('Branch created successfully', branch),
        );
    };

    public updateBranch = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const actor = req.currentUser as IJwtPayload;
        const branch = await this.branchService.updateBranch(
            restaurantId,
            req.body as IBranchUpdateInput,
            req.file,
            { userId: actor.userId, role: actor.role },
        );
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Branch updated successfully', branch));
    };

    public toggleBranchBlock = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const branch = await this.branchService.toggleBranchBlock(restaurantId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(
                `Branch ${branch.isBlocked ? 'blocked' : 'activated'} successfully`,
                branch,
            ),
        );
    };

    public getBranchStaff = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const actor = req.currentUser as IJwtPayload;
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const role = typeof req.query.role === 'string' ? req.query.role : undefined;

        const data = await this.branchService.getBranchStaff({
            branchId: restaurantId,
            actorUserId: actor.userId,
            actorRole: actor.role,
            page,
            limit,
            search,
            role,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch staff fetched successfully', data),
        );
    };

    public createBranchStaff = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const actor = req.currentUser as IJwtPayload;
        const body = req.body as {
            name: string;
            email: string;
            password: string;
            phone?: number;
            role: UserRole.BRANCH_ADMIN | UserRole.BRANCH_EXECUTIVE;
        };
        const created = await this.branchService.createBranchStaff({
            branchId: restaurantId,
            dto: body,
            actor: { userId: actor.userId, role: actor.role },
        });
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse('Branch staff created successfully', created),
        );
    };

    public updateBranchStaff = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId, userId } = req.params as { restaurantId: string; userId: string };
        const actor = req.currentUser as IJwtPayload;
        const body = req.body as {
            name?: string;
            phone?: number;
            role?: UserRole.BRANCH_ADMIN | UserRole.BRANCH_EXECUTIVE;
            password?: string;
        };
        const updated = await this.branchService.updateBranchStaff({
            branchId: restaurantId,
            userId,
            dto: body,
            actor: { userId: actor.userId, role: actor.role },
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch staff updated successfully', updated),
        );
    };

    public toggleBranchStaffBlock = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId, userId } = req.params as { restaurantId: string; userId: string };
        const actor = req.currentUser as IJwtPayload;
        const updated = await this.branchService.toggleBranchStaffBlock({
            branchId: restaurantId,
            userId,
            actorUserId: actor.userId,
            actorRole: actor.role,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(
                `Branch staff ${updated.isBlocked ? 'blocked' : 'unblocked'} successfully`,
                updated,
            ),
        );
    };

    public getDefaultBranchTiming = async (req: Request, res: Response): Promise<void> => {
        const data = await this.branchTimingService.getDefaultTiming();
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Default branch timing fetched successfully', data),
        );
    };

    public updateDefaultBranchTiming = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const { weeklyTiming } = req.body as { weeklyTiming: IDayTiming[] };
        const data = await this.branchTimingService.updateDefaultTiming(weeklyTiming, {
            userId: actor.userId,
            role: actor.role,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Default branch timing updated successfully', data),
        );
    };

    public getBranchTiming = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const data = await this.branchTimingService.getBranchTiming(restaurantId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch timing fetched successfully', data),
        );
    };

    public updateBranchTiming = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const actor = req.currentUser as IJwtPayload;
        const { weeklyTiming } = req.body as { weeklyTiming: IDayTiming[] };
        const data = await this.branchTimingService.updateBranchTiming({
            restaurantId,
            weeklyTiming,
            actor: { userId: actor.userId, role: actor.role },
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch timing updated successfully', data),
        );
    };

    public resetBranchTimingToDefault = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const actor = req.currentUser as IJwtPayload;
        const data = await this.branchTimingService.resetBranchTimingToDefault({
            restaurantId,
            actor: { userId: actor.userId, role: actor.role },
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch timing reset to default successfully', data),
        );
    };

    public markBranchHoliday = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId } = req.params as RestaurantId;
        const actor = req.currentUser as IJwtPayload;
        const { date, reason } = req.body as { date: string; reason: string };
        const data = await this.branchTimingService.markBranchHoliday({
            restaurantId,
            date,
            reason,
            actor: { userId: actor.userId, role: actor.role },
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch holiday saved successfully', data),
        );
    };

    public removeBranchHoliday = async (req: Request, res: Response): Promise<void> => {
        const { restaurantId, date } = req.params as { restaurantId: string; date: string };
        const actor = req.currentUser as IJwtPayload;
        const data = await this.branchTimingService.removeBranchHoliday({
            restaurantId,
            date,
            actor: { userId: actor.userId, role: actor.role },
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Branch holiday removed successfully', data),
        );
    };
}
