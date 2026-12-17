import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { DEFAULT_LIMIT_VALUE, DEFAULT_PAGE_VALUE, HTTP_STATUS_CODE } from '../constants';
import { CreateCompanyUserDto, RbacService } from '../services';
import { IJwtPayload, PermissionEffect } from '../types';
import { createSuccessResponse } from '../utils';

@autoInjectable()
export class RbacController {
    constructor(private readonly rbacService: RbacService) {}

    public getMyPermissions = async (req: Request, res: Response): Promise<void> => {
        const { userId, role } = req.currentUser as IJwtPayload;
        const permissions = await this.rbacService.getEffectivePermissions(userId, role);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Effective permissions fetched successfully', permissions),
        );
    };

    public getRolesWithPermissions = async (req: Request, res: Response): Promise<void> => {
        const roles = await this.rbacService.getAllRolesWithPermissions();
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Roles and permissions fetched successfully', roles),
        );
    };

    public getPermissions = async (req: Request, res: Response): Promise<void> => {
        const permissions = await this.rbacService.getAllPermissions();
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Permissions fetched successfully', permissions),
        );
    };

    public assignPermission = async (req: Request, res: Response): Promise<void> => {
        const { roleName, permissionName } = req.body as { roleName: string; permissionName: string };
        const updatedPermissions = await this.rbacService.assignPermissionToRole(roleName, permissionName);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Permission assigned to role successfully', updatedPermissions),
        );
    };

    public removePermission = async (req: Request, res: Response): Promise<void> => {
        const { roleName, permissionName } = req.body as { roleName: string; permissionName: string };
        const updatedPermissions = await this.rbacService.removePermissionFromRole(roleName, permissionName);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Permission removed from role successfully', updatedPermissions),
        );
    };

    public resetRolePermissions = async (req: Request, res: Response): Promise<void> => {
        const { roleName } = req.body as { roleName: string };
        const updatedPermissions = await this.rbacService.resetRolePermissionsToDefault(roleName);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Role permissions reset to default successfully', updatedPermissions),
        );
    };

    public getUsers = async (req: Request, res: Response): Promise<void> => {
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const role = typeof req.query.role === 'string' ? req.query.role : undefined;
        const users = await this.rbacService.getUsersForRbac(search, role);
        res.status(HTTP_STATUS_CODE.OK).json(createSuccessResponse('Users fetched successfully', users));
    };

    public getUserPermissions = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.params;
        const detail = await this.rbacService.getUserPermissionsDetail(userId);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('User permissions fetched successfully', detail),
        );
    };

    public setUserPermission = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.params;
        const { permissionName, effect } = req.body as {
            permissionName: string;
            effect: PermissionEffect;
        };
        const { userId: assignedBy } = req.currentUser as IJwtPayload;
        const detail = await this.rbacService.setUserPermission(userId, permissionName, effect, assignedBy);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('User permission updated successfully', detail),
        );
    };

    public removeUserPermission = async (req: Request, res: Response): Promise<void> => {
        const { userId } = req.params;
        const { permissionName } = req.body as { permissionName: string };
        const detail = await this.rbacService.removeUserPermission(userId, permissionName);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('User permission override removed successfully', detail),
        );
    };

    public createCompanyUser = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const created = await this.rbacService.createCompanyUser(req.body as CreateCompanyUserDto, {
            userId: actor.userId,
            role: actor.role,
        });
        res.status(HTTP_STATUS_CODE.CREATED).json(
            createSuccessResponse('Company user created successfully', created),
        );
    };

    public getCompanyUsers = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const search = typeof req.query.search === 'string' ? req.query.search : undefined;
        const role = typeof req.query.role === 'string' ? req.query.role : undefined;
        const branchId = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;
        const page = Number(req.query.page) || DEFAULT_PAGE_VALUE;
        const limit = Number(req.query.limit) || DEFAULT_LIMIT_VALUE;
        const companyUsersData = await this.rbacService.getCompanyUsersPaginated({
            actorRole: actor.role,
            page,
            limit,
            search,
            role,
            branchId,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Company users fetched successfully', companyUsersData),
        );
    };

    public updateCompanyUserPassword = async (req: Request, res: Response): Promise<void> => {
        const actor = req.currentUser as IJwtPayload;
        const { userId } = req.params;
        const { password } = req.body as { password: string };
        const updated = await this.rbacService.updateCompanyUserPassword(userId, password, {
            userId: actor.userId,
            role: actor.role,
        });
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Company staff password updated successfully', updated),
        );
    };
}
