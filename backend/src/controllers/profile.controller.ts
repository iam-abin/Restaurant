import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { IProfileDocument } from '../database/models';
import { createSuccessResponse } from '../utils';
import { ProfileService } from '../services';
import {
    ICustomerAdminUpdateInput,
    IJwtPayload,
    IProfilesData,
    ISearchProfileData,
    Pagination,
    ProfileUpdate,
    SearchQueryParams,
} from '../types';
import { CustomerStatusFilter } from '../database/repositories/customer-admin.helper';
import { DEFAULT_LIMIT_VALUE, DEFAULT_PAGE_VALUE, HTTP_STATUS_CODE } from '../constants';

@autoInjectable()
export class ProfileController {
    constructor(private readonly profileService: ProfileService) {}

    public getProfile = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.currentUser as IJwtPayload;
        const user: IProfileDocument | null = await this.profileService.getProfile(userId);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('User Profile', user));
    };

    public getProfiles = async (req: Request, res: Response): Promise<void> => {
        const { page = DEFAULT_PAGE_VALUE, limit = DEFAULT_LIMIT_VALUE } = req.query as Pagination;
        const profilesData: IProfilesData = await this.profileService.getUserProfiles(
            page as number,
            limit as number,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('User Profiles fetched successfully', profilesData),
        );
    };

    public searchProfile = async (req: Request, res: Response): Promise<void> => {
        const {
            searchText,
            page = DEFAULT_PAGE_VALUE,
            limit = DEFAULT_LIMIT_VALUE,
        } = req.query as SearchQueryParams;
        const profilesData: ISearchProfileData = await this.profileService.searchProfileByName(
            searchText as string,
            page as number,
            limit as number,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('User Profiles fetched successfully', profilesData),
        );
    };

    public editProfile = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.currentUser as IJwtPayload;
        const user: IProfileDocument | null = await this.profileService.updateProfile(
            userId,
            req.body as ProfileUpdate,
        );
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Profile updated successfully', user));
    };

    public getCustomersAdmin = async (req: Request, res: Response): Promise<void> => {
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;
        const status =
            typeof req.query.status === 'string' ? (req.query.status as CustomerStatusFilter) : undefined;

        const data = await this.profileService.getCustomersAdminPaginated({
            page,
            limit,
            search,
            branchId,
            status,
        });
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Customers fetched successfully', data));
    };

    public getCustomerOrdersAdmin = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.params;
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;

        const data = await this.profileService.getCustomerOrdersAdminPaginated({
            userId,
            branchId,
            page,
            limit,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Customer orders fetched successfully', data),
        );
    };

    public updateCustomerAdmin = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.params;
        const updated = await this.profileService.updateCustomerAdmin(
            userId,
            req.body as ICustomerAdminUpdateInput,
        );
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Customer updated successfully', updated));
    };
}
