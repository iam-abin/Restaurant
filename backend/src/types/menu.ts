import { IMenuDocument } from '../database/models';

export interface IMenu {
    name: string;
    description: string;
    price: number;
    salePrice: number;
    imageUrl: string;
    image?: string;
    clearImage?: boolean;
    cuisine: string;
    cuisineId?: string;
    categoryId?: string | null;
    subCategoryId?: string | null;
    featured: boolean;
    restaurantId?: string;
    isGlobal?: boolean;
    createdBy?: string;
    isClosed: boolean;
}

export type MenuAvailabilityItem = Omit<
    IMenuDocument,
    keyof Document | '$assertPopulated' | '$clearModifiedPaths' | '$clone'
> & {
    _id: unknown;
    globalDisabled?: boolean;
    branchDisabled?: boolean;
};

export type Menu = {
    menu: MenuAvailabilityItem[];
    numberOfPages: number;
};

export type MenuId = {
    menuItemId: string;
};

export interface IAdminProductItem {
    _id: string;
    name: string;
    description: string;
    price: number;
    salePrice: number;
    imageUrl: string;
    cuisine: string;
    categoryId?: string | null;
    categoryName?: string | null;
    subCategoryId?: string | null;
    subCategoryName?: string | null;
    featured: boolean;
    isGlobal: boolean;
    isClosed: boolean;
    activeBranchesCount: number;
    inactiveBranchesCount: number;
    totalBranchesCount: number;
    createdAt?: Date;
}

export interface ICategorySummaryItem {
    _id: string;
    name: string;
    slug: string;
    description?: string;
    parentId?: { _id: string; name: string } | null;
    isActive: boolean;
    subCategoriesCount: number;
    createdAt?: Date;
}

export interface ICategoryTreeItem {
    _id: string;
    name: string;
    slug: string;
    description?: string;
    subCategories: {
        _id: string;
        name: string;
        slug: string;
        description?: string;
    }[];
}

export interface ICategoriesPaginatedData {
    categories: ICategorySummaryItem[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
    summary: {
        total: number;
        topLevel: number;
        subCategories: number;
        active: number;
    };
}

export interface IAdminProductsSummary {
    totalProducts: number;
    globallyActive: number;
    globallyDisabled: number;
    totalBranches: number;
}

export interface IAdminProductsPaginatedData {
    products: IAdminProductItem[];
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
    summary: IAdminProductsSummary;
}

export interface IAdminProductBranchStatusItem {
    branchId: string;
    branchName: string;
    city: string;
    country: string;
    branchIsBlocked: boolean;
    globalDisabled: boolean;
    branchDisabled: boolean;
    isActiveForBranch: boolean;
    disabledReason: 'global' | 'branch' | 'branch_blocked' | null;
}

export interface IAdminProductBranchesData {
    product: {
        _id: string;
        name: string;
        imageUrl: string;
        cuisine: string;
        price: number;
        salePrice: number;
        isClosed: boolean;
        isGlobal: boolean;
    };
    branches: IAdminProductBranchStatusItem[];
    counts: {
        active: number;
        inactive: number;
        total: number;
    };
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
}
