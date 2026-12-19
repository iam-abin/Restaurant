import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { createSuccessResponse, getCurrentYear } from '../utils';
import { DashboardService } from '../services';
import {
    IAdminDashboardCard,
    IAdminDashboardGraph,
    IAdminReportQuery,
    IAdminReportResponse,
    IJwtPayload,
    IRestaurantDashboard,
} from '../types';
import { HTTP_STATUS_CODE } from '../constants';

@autoInjectable()
export class DashboardController {
    constructor(private readonly dashboardService: DashboardService) {}

    public getRestaurantDashboard = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.currentUser as IJwtPayload;
        const dashboardData: IRestaurantDashboard = await this.dashboardService.getRestaurantDashboardData(
            userId,
            req.query as IAdminReportQuery,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Restaurant Dashboard Data fetched successfully', dashboardData),
        );
    };

    public getAdminDashboardCards = async (req: Request, res: Response): Promise<void> => {
        const dashboardData: IAdminDashboardCard = await this.dashboardService.getAdminDashboardCardData(
            req.query as IAdminReportQuery,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Admin Dashboard Data fetched successfully', dashboardData),
        );
    };

    public getAdminDashboardGraphs = async (req: Request, res: Response): Promise<void> => {
        const query = req.query as IAdminReportQuery;
        const normalizedQuery: IAdminReportQuery = query.period
            ? query
            : { period: 'today', year: query.year ?? getCurrentYear() };
        const dashboardData: IAdminDashboardGraph =
            await this.dashboardService.getAdminDashboardGraphData(normalizedQuery);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Admin Dashboard Data fetched successfully', dashboardData),
        );
    };

    public getAdminReport = async (req: Request, res: Response): Promise<void> => {
        const reportData: IAdminReportResponse = await this.dashboardService.getAdminReportData(
            req.query as IAdminReportQuery,
        );
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Admin report fetched successfully', reportData),
        );
    };
}
