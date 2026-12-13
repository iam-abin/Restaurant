import { ICuisineResponse1 } from './cuisine';

export interface IMenu {
    _id: string;
    name: string;
    description: string;
    cuisineId: ICuisineResponse1 | string;
    cuisine: string;
    categoryId?: { _id: string; name: string } | string | null;
    subCategoryId?: { _id: string; name: string } | string | null;
    price: number;
    salePrice?: number | undefined;
    imageUrl: string;
    restaurantId?: string;
    isGlobal?: boolean;
    globalDisabled?: boolean;
    branchDisabled?: boolean;
    featured: boolean;
    isClosed: boolean;
}

export type Menu = {
    menu: IMenu[];
    numberOfPages: number;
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
    createdAt?: string;
}

export interface ICategorySummaryItem {
    _id: string;
    name: string;
    slug: string;
    description?: string;
    parentId?: { _id: string; name: string } | null;
    isActive: boolean;
    subCategoriesCount: number;
    createdAt?: string;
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

export interface ICategoriesPaginatedResponse {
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

export interface IPublicShowcaseBranch {
    _id: string;
    name: string;
    city: string;
    country: string;
    deliveryTime: number;
    imageUrl: string;
}

export interface IPublicShowcaseProduct {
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
    availableBranchesCount: number;
    availableBranches: IPublicShowcaseBranch[];
}

export interface IPublicCatalogShowcaseResponse {
    products: IPublicShowcaseProduct[];
    categories: ICategoryTreeItem[];
    branches: IPublicShowcaseBranch[];
    totalBranchesCount: number;
    numberOfPages: number;
    totalCount: number;
    page: number;
    limit: number;
}

export interface IAdminProductsSummary {
    totalProducts: number;
    globallyActive: number;
    globallyDisabled: number;
    totalBranches: number;
}

export interface IAdminProductsPaginatedResponse {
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

export interface IAdminProductBranchesResponse {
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
