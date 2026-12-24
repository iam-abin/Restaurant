import { autoInjectable } from 'tsyringe';
import {
    CompanyRole,
    IBranchCreateInput,
    IBranchesPaginatedData,
    IBranchListItem,
    IBranchUpdateInput,
    ICompanyUser,
    UserRole,
} from '../types';
import {
    AddressRepository,
    CompanyUserRepository,
    PlatformTimingRepository,
    RestaurantRepository,
    RoleRepository,
} from '../database/repositories';
import { ICompanyUserDocument } from '../database/models';
import { DEFAULT_WEEKLY_TIMING } from '../constants';
import { resolveBranchTimingInfo } from '../helpers/branch-timing.helper';
import { invalidateAuthUserCache, invalidateRestaurantCache } from '../helpers/cache.helper';
import { SessionService } from './session.service';
import { executeTransaction, getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import { S3Helper } from '../helpers/s3.helper';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors';

@autoInjectable()
export class BranchService {
    constructor(
        private readonly companyUserRepository: CompanyUserRepository,
        private readonly addressRepository: AddressRepository,
        private readonly restaurantRepository: RestaurantRepository,
        private readonly roleRepository: RoleRepository,
        private readonly platformTimingRepository?: PlatformTimingRepository,
        private readonly sessionService?: SessionService,
        private readonly s3Helper: S3Helper = new S3Helper(),
    ) {}

    private isPlatformAdmin = (role: UserRole): boolean =>
        role === UserRole.SUPER_ADMIN || role === UserRole.ADMIN;

    private assertBranchAccess = async (
        branchId: string,
        actor: { userId?: string; role: UserRole },
        actionLabel: string,
    ): Promise<void> => {
        if (this.isPlatformAdmin(actor.role)) return;
        if (!actor.userId) {
            throw new ForbiddenError(`You can only ${actionLabel} for your assigned branch`);
        }
        const assignedBranch = await this.restaurantRepository.findRestaurantForCompanyUser(actor.userId);
        if (!assignedBranch || assignedBranch._id.toString() !== branchId) {
            throw new ForbiddenError(`You can only ${actionLabel} for your assigned branch`);
        }
    };

    private resolveStaffForBranchMutation = async (
        branchId: string,
        userId: string,
        actorRole: UserRole,
        actionLabel: string,
    ): Promise<ICompanyUserDocument> => {
        const staff = await this.companyUserRepository.findById(userId);
        if (!staff || staff.branchId?.toString() !== branchId) {
            throw new NotFoundError('Staff member not found under this branch');
        }
        if (staff.role === UserRole.BRANCH_ADMIN && !this.isPlatformAdmin(actorRole)) {
            throw new ForbiddenError(`Only superAdmin or admin can ${actionLabel} branchAdmin accounts`);
        }
        return staff;
    };

    public getBranchesPaginated = async (options: {
        page: number;
        limit: number;
        search?: string;
        status?: 'active' | 'blocked';
    }): Promise<IBranchesPaginatedData> => {
        const skip = getPaginationSkipValue(options.page, options.limit);
        const [{ branches, totalCount }, defaultTimingDoc] = await Promise.all([
            this.restaurantRepository.findBranchesPaginated({
                search: options.search,
                status: options.status,
                skip,
                limit: options.limit,
            }),
            this.platformTimingRepository?.getDefaultTiming() ?? Promise.resolve(null),
        ]);

        const defaultWeekly = defaultTimingDoc?.weeklyTiming ?? DEFAULT_WEEKLY_TIMING;
        const enrichedBranches = branches.map((branch) => ({
            ...branch,
            timing: resolveBranchTimingInfo(branch, defaultWeekly),
        }));

        return {
            restaurants: enrichedBranches,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, options.limit),
            totalCount,
            page: options.page,
            limit: options.limit,
        };
    };

    public createBranch = async (
        dto: IBranchCreateInput,
        actorId: string,
        file?: Express.Multer.File,
    ): Promise<IBranchListItem> => {
        const imageUrl = file
            ? await this.s3Helper.uploadMulterFile(file, 'restaurants')
            : dto.imageUrl?.trim() || dto.image?.trim();

        const createdId = await executeTransaction(async (session) => {
            const addressDoc = await this.addressRepository.createAddress(
                {
                    address: dto.address,
                    city: dto.city,
                    country: dto.country,
                    userId: actorId,
                },
                session,
            );

            const branch = await this.restaurantRepository.createBranch(
                {
                    name: dto.name,
                    phone: dto.phone,
                    deliveryTime: dto.deliveryTime ?? 30,
                    addressId: addressDoc._id.toString(),
                    createdBy: actorId,
                    ...(dto.ownerId ? { ownerId: dto.ownerId } : {}),
                    ...(imageUrl ? { imageUrl } : {}),
                    isBlocked: false,
                },
                session,
            );

            return branch._id.toString();
        });

        await invalidateRestaurantCache(createdId);
        const branchWithDetails = await this.restaurantRepository.findBranchWithDetailsById(createdId);
        if (!branchWithDetails) {
            throw new NotFoundError('Created branch not found');
        }
        return branchWithDetails;
    };

    public updateBranch = async (
        restaurantId: string,
        dto: IBranchUpdateInput,
        file?: Express.Multer.File,
        actor?: { userId: string; role: UserRole },
    ): Promise<IBranchListItem> => {
        if (actor) {
            await this.assertBranchAccess(restaurantId, actor, 'update branch details');
        }
        const existing = await this.restaurantRepository.findBranchWithDetailsById(restaurantId);
        if (!existing) throw new NotFoundError('Branch not found');

        let imageUrl: string | undefined;
        if (dto.clearImage) {
            imageUrl = '';
        } else if (file) {
            imageUrl = await this.s3Helper.uploadMulterFile(file, 'restaurants');
        } else {
            const candidate = dto.imageUrl?.trim() || dto.image?.trim();
            if (candidate) imageUrl = candidate;
        }

        await executeTransaction(async (session) => {
            let addressId = existing.addressId?._id?.toString();
            const hasAddressChanges =
                dto.address !== undefined || dto.city !== undefined || dto.country !== undefined;

            if (hasAddressChanges) {
                if (addressId) {
                    await this.addressRepository.updateAddressById(
                        addressId,
                        {
                            ...(dto.address !== undefined ? { address: dto.address } : {}),
                            ...(dto.city !== undefined ? { city: dto.city } : {}),
                            ...(dto.country !== undefined ? { country: dto.country } : {}),
                        },
                        session,
                    );
                } else {
                    const addressDoc = await this.addressRepository.createAddress(
                        {
                            address: dto.address || '',
                            city: dto.city || '',
                            country: dto.country || '',
                        },
                        session,
                    );
                    addressId = addressDoc._id.toString();
                }
            }

            await this.restaurantRepository.updateBranchById(
                restaurantId,
                {
                    ...(dto.name !== undefined ? { name: dto.name } : {}),
                    ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
                    ...(dto.deliveryTime !== undefined ? { deliveryTime: dto.deliveryTime } : {}),
                    ...(addressId ? { addressId } : {}),
                    ...(imageUrl !== undefined ? { imageUrl } : {}),
                },
                session,
            );
        });

        if (imageUrl !== undefined) {
            await this.s3Helper.deleteIfReplaced(existing.imageUrl, imageUrl);
        }

        await invalidateRestaurantCache(restaurantId);
        const updated = await this.restaurantRepository.findBranchWithDetailsById(restaurantId);
        if (!updated) throw new NotFoundError('Branch not found');
        return updated;
    };

    public toggleBranchBlock = async (restaurantId: string): Promise<IBranchListItem> => {
        const existing = await this.restaurantRepository.findBranchWithDetailsById(restaurantId);
        if (!existing) throw new NotFoundError('Branch not found');

        await this.restaurantRepository.updateBranchById(restaurantId, {
            isBlocked: !existing.isBlocked,
        });

        await invalidateRestaurantCache(restaurantId);
        const updated = await this.restaurantRepository.findBranchWithDetailsById(restaurantId);
        if (!updated) throw new NotFoundError('Branch not found');
        return updated;
    };

    public getBranchStaff = async (options: {
        branchId: string;
        actorUserId?: string;
        actorRole: UserRole;
        page: number;
        limit: number;
        search?: string;
        role?: string;
    }): Promise<{
        branch: IBranchListItem;
        staff: ICompanyUser[];
        numberOfPages: number;
        totalCount: number;
        page: number;
        limit: number;
        counts: { branchAdmins: number; branchExecutives: number };
    }> => {
        if (!this.isPlatformAdmin(options.actorRole)) {
            await this.assertBranchAccess(
                options.branchId,
                { userId: options.actorUserId, role: options.actorRole },
                'view staff',
            );
        }
        const branch = await this.restaurantRepository.findBranchWithDetailsById(options.branchId);
        if (!branch) throw new NotFoundError('Branch not found');

        const allowedBranchRoles: readonly CompanyRole[] = this.isPlatformAdmin(options.actorRole)
            ? [UserRole.BRANCH_ADMIN, UserRole.BRANCH_EXECUTIVE]
            : [UserRole.BRANCH_EXECUTIVE];

        if (options.role && !allowedBranchRoles.includes(options.role as CompanyRole)) {
            throw new ForbiddenError('You do not have permission to view this branch role');
        }

        const skip = getPaginationSkipValue(options.page, options.limit);
        const { users, totalCount, countsByRole } =
            await this.companyUserRepository.findCompanyUsersPaginated({
                branchId: options.branchId,
                search: options.search,
                role: options.role,
                roles: allowedBranchRoles,
                skip,
                limit: options.limit,
            });

        return {
            branch,
            staff: users,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, options.limit),
            totalCount,
            page: options.page,
            limit: options.limit,
            counts: {
                branchAdmins: countsByRole[UserRole.BRANCH_ADMIN] ?? 0,
                branchExecutives: countsByRole[UserRole.BRANCH_EXECUTIVE] ?? 0,
            },
        };
    };

    public createBranchStaff = async (options: {
        branchId: string;
        dto: {
            name: string;
            email: string;
            password: string;
            phone?: number;
            role: UserRole.BRANCH_ADMIN | UserRole.BRANCH_EXECUTIVE;
        };
        actor: { userId: string; role: UserRole };
    }): Promise<ICompanyUserDocument> => {
        const { role: targetRole } = options.dto;
        if (targetRole !== UserRole.BRANCH_ADMIN && targetRole !== UserRole.BRANCH_EXECUTIVE) {
            throw new BadRequestError('Branch staff role must be branchAdmin or branchExecutive');
        }
        if (targetRole === UserRole.BRANCH_ADMIN && !this.isPlatformAdmin(options.actor.role)) {
            throw new ForbiddenError('Only superAdmin or admin can add branchAdmin staff');
        }
        await this.assertBranchAccess(options.branchId, options.actor, 'add staff');

        const branch = await this.restaurantRepository.findBranchWithDetailsById(options.branchId);
        if (!branch) throw new NotFoundError('Branch not found');

        const existingUser = await this.companyUserRepository.findByEmail(options.dto.email);
        if (existingUser) {
            throw new BadRequestError('A staff account with this email already exists');
        }

        const roleDoc = await this.roleRepository.findByName(targetRole);
        const created = await this.companyUserRepository.createCompanyUser({
            name: options.dto.name,
            email: options.dto.email,
            password: options.dto.password,
            phone: options.dto.phone,
            role: targetRole as CompanyRole,
            ...(roleDoc ? { roleId: roleDoc._id.toString() } : {}),
            branchId: options.branchId,
            createdBy: options.actor.userId,
            isVerified: true,
            isBlocked: false,
        });

        if (targetRole === UserRole.BRANCH_ADMIN && !branch.ownerId) {
            await this.restaurantRepository.updateBranchById(options.branchId, {
                ownerId: created._id.toString(),
            });
        }

        return created;
    };

    public updateBranchStaff = async (options: {
        branchId: string;
        userId: string;
        dto: {
            name?: string;
            phone?: number;
            role?: UserRole.BRANCH_ADMIN | UserRole.BRANCH_EXECUTIVE;
            password?: string;
        };
        actor: { userId: string; role: UserRole };
    }): Promise<ICompanyUserDocument> => {
        await this.assertBranchAccess(options.branchId, options.actor, 'update staff');
        await this.resolveStaffForBranchMutation(
            options.branchId,
            options.userId,
            options.actor.role,
            'update',
        );

        if (options.dto.password !== undefined && options.actor.role !== UserRole.SUPER_ADMIN) {
            throw new ForbiddenError('Only superAdmin can update staff passwords');
        }

        let roleIdUpdate: string | undefined;
        if (options.dto.role) {
            if (
                options.dto.role !== UserRole.BRANCH_ADMIN &&
                options.dto.role !== UserRole.BRANCH_EXECUTIVE
            ) {
                throw new BadRequestError('Branch staff role must be branchAdmin or branchExecutive');
            }
            if (!this.isPlatformAdmin(options.actor.role)) {
                throw new ForbiddenError('Only superAdmin or admin can change branch staff roles');
            }
            const roleDoc = await this.roleRepository.findByName(options.dto.role);
            roleIdUpdate = roleDoc?._id.toString();
        }

        const updated = await this.companyUserRepository.updateCompanyUser(options.userId, {
            ...(options.dto.name !== undefined ? { name: options.dto.name } : {}),
            ...(options.dto.phone !== undefined ? { phone: options.dto.phone } : {}),
            ...(options.dto.role !== undefined ? { role: options.dto.role as CompanyRole } : {}),
            ...(roleIdUpdate ? { roleId: roleIdUpdate } : {}),
            ...(options.dto.password !== undefined ? { password: options.dto.password } : {}),
        });
        if (!updated) throw new NotFoundError('Staff member not found');
        await invalidateAuthUserCache('company', options.userId);
        if (options.dto.password !== undefined) {
            await this.sessionService?.revokeAllUserSessions(options.userId, 'company');
        }
        return updated;
    };

    public toggleBranchStaffBlock = async (options: {
        branchId: string;
        userId: string;
        actorUserId?: string;
        actorRole: UserRole;
    }): Promise<ICompanyUserDocument> => {
        if (!this.isPlatformAdmin(options.actorRole)) {
            await this.assertBranchAccess(
                options.branchId,
                { userId: options.actorUserId, role: options.actorRole },
                'block or unblock staff',
            );
        }
        const staff = await this.resolveStaffForBranchMutation(
            options.branchId,
            options.userId,
            options.actorRole,
            'block or unblock',
        );
        const updated = await this.companyUserRepository.updateCompanyUser(options.userId, {
            isBlocked: !staff.isBlocked,
        });
        if (!updated) throw new NotFoundError('Staff member not found');
        await invalidateAuthUserCache('company', options.userId);
        return updated;
    };
}
