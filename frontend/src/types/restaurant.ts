import { IAddress } from './address';
import { ICuisine, ICuisineResponse, ICuisineResponse1 } from './cuisine';
import { UserRole } from './roles';
import { IUser } from './user';

export const DAYS_OF_WEEK = [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export interface IDayTiming {
    day: DayOfWeek;
    isOpen: boolean;
    openTime: string;
    closeTime: string;
}

export interface IBranchHoliday {
    date: string;
    reason: string;
    createdBy?: string;
    createdAt?: string;
}

export interface IBranchTimingInfo {
    usesDefaultTiming: boolean;
    weeklyTiming: IDayTiming[];
    holidays: IBranchHoliday[];
    todayHoliday: IBranchHoliday | null;
    todayTiming: IDayTiming | null;
    isOpenToday: boolean;
}

export interface IRestaurant {
    _id?: string;
    name?: string;
    phone?: number;
    ownerId?: IUser | null;
    addressId: IAddress;
    city: string;
    country: string;
    deliveryTime: number;
    imageUrl: string;
    image?: File;
    rating: number;
    cuisines: ICuisine[];
}

export interface IRestaurantCard {
    _id: string;
    restaurantName: string;
    imageUrl: string;
    city: string;
    country: string;
    cuisines: string[];
    rating: number;
}

export interface IRestaurantsResponse {
    restaurants: IRestaurant[] | null;
    numberOfPages: number;
}

export interface IRestaurantResponse {
    _id: string;
    restaurant: IRestaurant;
    cuisines: ICuisineResponse[];
    timing?: IBranchTimingInfo;
}

export interface ISearchResult {
    _id: string;
    imageUrl: string;
    city: string;
    country: string;
    restaurantName: string;
    rating: number;
    cuisines: string[];
}

export interface IRestaurantResult {
    restaurant: IRestaurantResponse2;
    restaurantCuisines: { cuisineId: ICuisineResponse1 }[];
    restaurantRating: number;
    restaurantRatingsCount: number;
    myRating: number;
    cartItemsCount: number;
    timing?: IBranchTimingInfo;
}

export interface IRestaurantResponse2 {
    _id: string; // Restaurant ID (MongoDB ObjectId as string)
    name?: string;
    ownerId: Omit<IUser, 'role' | 'isBlocked' | 'isVerified'> | null;
    deliveryTime: number; // Delivery time in minutes (or other unit)
    addressId: IAddress | null;
    imageUrl: string; // Image URL for the restaurant
}

export type SearchResponse = {
    restaurants: ISearchResult[];
    numberOfPages: number;
};

export interface IBranchStaffCounts {
    branchAdmins: number;
    branchExecutives: number;
    totalStaff: number;
}

export interface IBranchListItem {
    _id: string;
    name: string;
    phone?: number;
    deliveryTime: number;
    imageUrl?: string;
    isBlocked: boolean;
    createdAt?: string;
    ownerId?: {
        _id: string;
        name: string;
        email: string;
        phone?: number;
        isBlocked?: boolean;
        role?: string;
    } | null;
    addressId?: {
        _id: string;
        address: string;
        city: string;
        country: string;
    } | null;
    staffCounts: IBranchStaffCounts;
    timing?: IBranchTimingInfo;
}

export interface IBranchesPaginatedResponse {
    restaurants: IBranchListItem[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
}

export type BranchStaffRole = UserRole.BRANCH_ADMIN | UserRole.BRANCH_EXECUTIVE;

export interface IBranchStaffItem {
    _id: string;
    name: string;
    email: string;
    phone?: number;
    role: BranchStaffRole | string;
    branchId?: string;
    isBlocked: boolean;
    isVerified: boolean;
    createdAt?: string;
}

export interface IBranchStaffPaginatedResponse {
    branch: IBranchListItem;
    staff: IBranchStaffItem[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
    counts: {
        branchAdmins: number;
        branchExecutives: number;
    };
}

export interface ICreateBranchStaffPayload {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role: BranchStaffRole;
}

export interface IUpdateBranchStaffPayload {
    name?: string;
    phone?: string;
    role?: BranchStaffRole;
    password?: string;
}
