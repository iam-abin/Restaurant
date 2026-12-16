import { IOrderDocument } from '../database/models';
import { PaymentMethodType } from './feature-settings';
import { Pagination } from './pagination';

export enum OrderStatus {
    PENDING = 'pending',
    CONFIRMED = 'confirmed',
    PREPARING = 'preparing',
    OUT_FOR_DELIVERY = 'outfordelivery',
    DELIVERED = 'delivered',
    FAILED = 'failed',
    CANCELLED = 'cancelled',
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'expired';

export type Status = {
    status: OrderStatus;
};

export type OrderId = {
    orderId: string;
};

export interface IOrderSnapshotItem {
    menuItemId: string;
    name: string;
    menuItemPrice: number;
    quantity: number;
    imageUrl?: string;
}

export interface IOrder {
    userId: string;
    restaurantId: string;
    addressId: string;
    totalAmount: number;
    status: OrderStatus;
    paymentMethod?: PaymentMethodType;
    paymentStatus?: PaymentStatus;
    stripeSessionId?: string;
    stripePaymentIntentId?: string;
    paidAt?: Date;
    items?: IOrderSnapshotItem[];
}

export type Orders = {
    orders: IOrderDocument[];
    numberOfPages: number;
};

export interface IOrderedItem {
    userId: string;
    orderId: string;
    restaurantId: string;
    menuItemId: string;
    menuItemPrice: number;
    quantity: number;
}

export type GetRestaurantOrders = Required<Pagination> & {
    ownerId: string;
    restaurantId: string;
};

export interface IStripeLintItems {
    price_data: {
        currency: string;
        product_data: {
            name: string;
            images?: string[];
        };
        unit_amount: number;
    };
    quantity: number;
}
