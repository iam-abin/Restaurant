import { autoInjectable } from 'tsyringe';
import { BadRequestError, NotFoundError } from '../errors';
import { AddressRepository, ProfileRepository, UserRepository } from '../database/repositories';
import { IAddressDocument, IProfileDocument } from '../database/models';
import {
    IAddress,
    ICustomerAdminItem,
    ICustomerAdminOrdersData,
    ICustomerAdminUpdateInput,
    ICustomersAdminPaginatedData,
    IProfile,
    IProfilesData,
    ISearchProfileData,
    IUser,
} from '../types';
import { CustomerStatusFilter } from '../database/repositories/customer-admin.helper';
import { executeTransaction, getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import { invalidateAuthUserCache } from '../helpers/cache.helper';
import { S3Helper } from '../helpers/s3.helper';

@autoInjectable()
export class ProfileService {
    constructor(
        private readonly profileRepository: ProfileRepository,
        private readonly addressRepository: AddressRepository,
        private readonly userRepository: UserRepository,
        private readonly s3Helper: S3Helper = new S3Helper(),
    ) {}

    public getProfile = async (userId: string): Promise<IProfileDocument | null> => {
        let profile: IProfileDocument | null = await this.profileRepository.findProfileByUserId(userId);
        const existingAddress = await this.addressRepository.findAddressByUserId(userId);

        if (!profile) {
            const customer = await this.userRepository.findUserById(userId);
            if (!customer) throw new NotFoundError('This profile does not exist');

            await this.profileRepository.updateProfile(userId, {
                userId,
                ...(existingAddress?._id ? { addressId: existingAddress._id.toString() } : {}),
            });
            profile = await this.profileRepository.findProfileByUserId(userId);
            return profile;
        }

        if (!profile.addressId && existingAddress?._id) {
            await this.profileRepository.updateProfile(userId, {
                addressId: existingAddress._id.toString(),
            });
            return {
                ...profile,
                addressId: existingAddress,
            } as IProfileDocument;
        }

        return profile;
    };

    public getUserProfiles = async (page: number, limit: number): Promise<IProfilesData> => {
        const skip: number = getPaginationSkipValue(page, limit);

        const [profiles, profilesCount]: [IProfileDocument[], number] = await Promise.all([
            this.profileRepository.findProfiles(skip, limit),
            this.profileRepository.countProfiles(),
        ]);

        const numberOfPages: number = getPaginationTotalNumberOfPages(profilesCount, limit);
        return { profiles, numberOfPages };
    };

    public searchProfileByName = async (
        searchText: string,
        page: number,
        limit: number,
    ): Promise<ISearchProfileData> => {
        const skip: number = getPaginationSkipValue(page, limit);

        const { profiles, totalCount } = await this.profileRepository.searchProfileByName(
            searchText,
            skip,
            limit,
        );

        const numberOfPages: number = getPaginationTotalNumberOfPages(totalCount, limit);
        return { profiles, numberOfPages };
    };

    public updateProfile = async (
        userId: string,
        updateData: Partial<
            Pick<IUser, 'name' | 'phone'> & IAddress & Pick<IProfile, 'image' | 'imageUrl' | 'clearImage'>
        >,
    ): Promise<IProfileDocument | null> => {
        const {
            name,
            phone,
            city,
            country,
            address,
            image,
            imageUrl: providedImageUrl,
            clearImage,
        } = updateData;
        const existingProfile = await this.profileRepository.findProfileByUserId(userId);
        const previousImageUrl = existingProfile?.imageUrl;

        const updatedProfile = await executeTransaction(async (session) => {
            let nextImageUrl: string | undefined;
            if (clearImage) {
                nextImageUrl = '';
            } else if (providedImageUrl?.trim()) {
                nextImageUrl = providedImageUrl.trim();
            } else if (image?.trim()) {
                const trimmed = image.trim();
                if (trimmed.startsWith('data:image/')) {
                    throw new BadRequestError(
                        'Direct base64 uploads are not allowed. Upload image to S3 first.',
                    );
                }
                nextImageUrl = trimmed;
            }

            await this.userRepository.updateUser(userId, { name, phone }, session);

            const addressData: IAddressDocument | null = await this.addressRepository.updateAddress(
                userId,
                { userId, city, country, address },
                session,
            );

            const profile: IProfileDocument | null = await this.profileRepository.updateProfile(
                userId,
                {
                    userId,
                    ...(addressData?._id ? { addressId: addressData._id.toString() } : {}),
                    ...(nextImageUrl !== undefined ? { imageUrl: nextImageUrl } : {}),
                },
                session,
            );

            return { profile, nextImageUrl };
        });

        if (updatedProfile.nextImageUrl !== undefined) {
            await this.s3Helper.deleteIfReplaced(previousImageUrl, updatedProfile.nextImageUrl);
        }

        await invalidateAuthUserCache('customer', userId);
        return updatedProfile.profile;
    };

    public getCustomersAdminPaginated = async (options: {
        page: number;
        limit: number;
        search?: string;
        branchId?: string;
        status?: CustomerStatusFilter;
    }): Promise<ICustomersAdminPaginatedData> => {
        const skip = getPaginationSkipValue(options.page, options.limit);
        const { customers, totalCount, summary } = await this.profileRepository.findCustomersAdminPaginated({
            search: options.search,
            branchId: options.branchId,
            status: options.status,
            skip,
            limit: options.limit,
        });

        return {
            customers,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, options.limit),
            totalCount,
            page: options.page,
            limit: options.limit,
            summary,
        };
    };

    public getCustomerOrdersAdminPaginated = async (options: {
        userId: string;
        branchId?: string;
        page: number;
        limit: number;
    }): Promise<ICustomerAdminOrdersData> => {
        const customer = await this.profileRepository.findCustomerAdminById(options.userId);
        if (!customer) throw new NotFoundError('Customer not found');

        const skip = getPaginationSkipValue(options.page, options.limit);
        const { orders, totalCount } = await this.profileRepository.findCustomerOrdersPaginated({
            userId: options.userId,
            branchId: options.branchId,
            skip,
            limit: options.limit,
        });

        return {
            customer,
            orders,
            numberOfPages: getPaginationTotalNumberOfPages(totalCount, options.limit),
            totalCount,
            page: options.page,
            limit: options.limit,
        };
    };

    public updateCustomerAdmin = async (
        userId: string,
        updateData: ICustomerAdminUpdateInput,
    ): Promise<ICustomerAdminItem> => {
        const existing = await this.userRepository.findUserById(userId);
        if (!existing) throw new NotFoundError('Customer not found');

        await executeTransaction(async (session) => {
            await this.userRepository.updateUser(
                userId,
                {
                    ...(updateData.name !== undefined ? { name: updateData.name } : {}),
                    ...(updateData.phone !== undefined ? { phone: updateData.phone } : {}),
                    ...(updateData.isVerified !== undefined ? { isVerified: updateData.isVerified } : {}),
                },
                session,
            );

            const hasAddressFields =
                updateData.address !== undefined ||
                updateData.city !== undefined ||
                updateData.country !== undefined;
            if (hasAddressFields) {
                const addressData = await this.addressRepository.updateAddress(
                    userId,
                    {
                        userId,
                        ...(updateData.address !== undefined ? { address: updateData.address } : {}),
                        ...(updateData.city !== undefined ? { city: updateData.city } : {}),
                        ...(updateData.country !== undefined ? { country: updateData.country } : {}),
                    },
                    session,
                );
                if (addressData?._id) {
                    await this.profileRepository.updateProfile(
                        userId,
                        { addressId: addressData._id.toString() },
                        session,
                    );
                }
            }
        });

        await invalidateAuthUserCache('customer', userId);
        const updated = await this.profileRepository.findCustomerAdminById(userId);
        if (!updated) throw new NotFoundError('Customer not found');
        return updated;
    };
}
