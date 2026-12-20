import mongoose from 'mongoose';
import { IRestaurantCuisineDocument, IRestaurantDocument } from '../database/models';
import { IBranchFeatureSettings } from './feature-settings';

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
    createdAt?: Date;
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
    ownerId?: string;
    createdBy?: string;
    addressId: string;
    name: string;
    phone?: number;
    city: string;
    country: string;
    deliveryTime: number;
    imageUrl?: string;
    cuisines: string;
    isBlocked?: boolean;
    usesDefaultTiming?: boolean;
    weeklyTiming?: IDayTiming[];
    holidays?: IBranchHoliday[];
    usesDefaultFeatures?: boolean;
    featureSettings?: IBranchFeatureSettings;
}

export interface IBranchCreateInput {
    name: string;
    phone?: number;
    address: string;
    city: string;
    country: string;
    deliveryTime?: number;
    imageUrl?: string;
    image?: string;
    ownerId?: string;
}

export interface IBranchUpdateInput {
    name?: string;
    phone?: number;
    address?: string;
    city?: string;
    country?: string;
    deliveryTime?: number;
    imageUrl?: string;
    image?: string;
    clearImage?: boolean;
}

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
    createdAt?: Date;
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
    usesDefaultTiming?: boolean;
    weeklyTiming?: IDayTiming[];
    holidays?: IBranchHoliday[];
    usesDefaultFeatures?: boolean;
    featureSettings?: IBranchFeatureSettings;
    timing?: IBranchTimingInfo;
}

export interface IBranchesPaginatedData {
    restaurants: IBranchListItem[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
}

export interface IRestaurantUpdate extends Omit<IRestaurant, 'ownerId' | 'addressId' | 'imageUrl'> {
    imageUrl?: string;
    image?: string;
    clearImage?: boolean;
}

export interface IRestaurantsData {
    restaurants: IRestaurantDocument[] | null;
    numberOfPages: number;
}

export interface ISearchFilterRestaurantResult {
    imageUrl: string;
    city: string;
    country: string;
    restaurantName: string;
    cuisines: string[];
    _id: mongoose.Schema.Types.ObjectId;
}

export interface IRestaurantResult {
    restaurant: IRestaurantDocument;
    restaurantCuisines: IRestaurantCuisineDocument[];
    restaurantRating: number;
    restaurantRatingsCount: number;
    myRating: number;
    cartItemsCount: number;
    timing?: IBranchTimingInfo;
}

export interface IRestaurantResponse {
    _id: string; // Restaurant ID
    name: string; // Restaurant name
    owner: {
        _id: string; // Owner/User ID
        name: string; // Owner/User name
        email: string; // Owner/User email
    } | null; // Owner/User details (nullable because of `preserveNullAndEmptyArrays`)
    address: {
        _id: string; // Address ID
        street: string; // Example field, adapt based on your Address schema
        city: string;
        state: string;
        country: string;
    } | null; // Address details (nullable because of `preserveNullAndEmptyArrays`)
    deliveryTime: number; // Delivery time in minutes (or other unit)
    imageUrl: string; // Image URL for the restaurant
}

export type SearchRestaurant = {
    searchText: string;
    searchQuery: string;
    selectedCuisines: string;
    page: number;
    limit: number;
};

export type SearchFilterResult = {
    restaurants: ISearchFilterRestaurantResult[];
    totalCount: number;
};

export type SearchFilterData = Omit<SearchFilterResult, 'totalCount'> & {
    numberOfPages: number;
};

// For admin
export interface ISearchRestaurantResult {
    restaurants: Pick<IRestaurantDocument, '_id' | 'imageUrl' | 'ownerId'>[];
    totalCount: number;
}

// For admin
export interface ISearchRestaurantData extends Omit<ISearchRestaurantResult, 'totalCount'> {
    numberOfPages: number;
}

export interface IRestaurantWithCuisines {
    restaurant: IRestaurantDocument | null;
    cuisines: IRestaurantCuisineDocument[];
    restaurantRating: number;
    restaurantRatingsCount: number;
    timing?: IBranchTimingInfo;
}

export type RestaurantId = {
    restaurantId: string;
};
