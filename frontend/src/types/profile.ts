import { IUser } from './user';
import { IAddress } from './address';

export interface IProfile {
    _id: string;
    userId: IUser | string;
    addressId: IAddress | string;
    imageUrl: string;
    image?: string;
    clearImage?: boolean;
}
export type ProfileUpdate = Partial<
    Pick<IProfile, 'image' | 'imageUrl' | 'clearImage'> &
        Pick<IUser, 'name' | 'phone'> &
        Omit<IAddress, 'userId'>
>;

export interface IProfilesResponse {
    profiles: IProfile[] | null;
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
    lastOrderAt?: string | null;
    branches: ICustomerAdminBranchRef[];
    createdAt?: string;
}

export interface ICustomerAdminSummary {
    totalCustomers: number;
    activeCustomers: number;
    blockedCustomers: number;
    verifiedCustomers: number;
}

export interface ICustomersAdminPaginatedResponse {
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
    createdAt: string;
    branch: {
        _id: string;
        name: string;
        imageUrl?: string;
    } | null;
    itemsCount: number;
    items: { name: string; quantity: number; price: number }[];
}

export interface ICustomerAdminOrdersResponse {
    customer: ICustomerAdminItem;
    orders: ICustomerAdminOrderItem[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
}

export interface IUpdateCustomerAdminPayload {
    name?: string;
    phone?: string;
    isVerified?: boolean;
    address?: string;
    city?: string;
    country?: string;
}
