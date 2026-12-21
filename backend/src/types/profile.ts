import { IProfileDocument } from '../database/models';
import { IAddress } from './address';
import { IUser } from './user';

export interface IProfile {
    userId: string;
    addressId: string;
    image: string;
    imageUrl?: string;
    clearImage?: boolean;
}

export type ProfileUpdate = Partial<
    Pick<IProfile, 'image' | 'imageUrl' | 'clearImage'> & Pick<IUser, 'name'> & Omit<IAddress, 'userId'>
>;

export interface IProfilesData {
    profiles: IProfileDocument[];
    numberOfPages: number;
}

export interface ISearchProfileResult {
    profiles: Pick<IProfileDocument, '_id' | 'imageUrl' | 'userId'>[];
    totalCount: number;
}

export interface ISearchProfileData extends Omit<ISearchProfileResult, 'totalCount'> {
    numberOfPages: number;
}

export interface ICustomerAdminBranchRef {
    _id: string;
    name: string;
}

export interface ICustomerAdminItem {
    _id: string;
    name: string;
    email: string;
    phone?: number;
    isVerified: boolean;
    isBlocked: boolean;
    imageUrl?: string;
    address?: {
        address?: string;
        city?: string;
        country?: string;
    } | null;
    totalOrders: number;
    totalSpent: number;
    lastOrderAt?: Date | null;
    branches: ICustomerAdminBranchRef[];
    createdAt?: Date;
}

export interface ICustomerAdminSummary {
    totalCustomers: number;
    activeCustomers: number;
    blockedCustomers: number;
    verifiedCustomers: number;
}

export interface ICustomersAdminPaginatedData {
    customers: ICustomerAdminItem[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
    summary: ICustomerAdminSummary;
}

export interface ICustomerAdminOrderItem {
    _id: string;
    totalAmount: number;
    status: string;
    createdAt: Date;
    branch: {
        _id: string;
        name: string;
        imageUrl?: string;
    } | null;
    itemsCount: number;
    items: { name: string; quantity: number; price: number }[];
}

export interface ICustomerAdminOrdersData {
    customer: ICustomerAdminItem;
    orders: ICustomerAdminOrderItem[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
}

export interface ICustomerAdminUpdateInput {
    name?: string;
    phone?: number;
    isVerified?: boolean;
    address?: string;
    city?: string;
    country?: string;
}
