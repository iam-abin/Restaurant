import { IAddress } from './address';
import { PaymentMethodType } from './feature-settings';
import { IRestaurantResponse } from './restaurant';
import { IUser } from './user';

export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'delivered' | 'failed' | 'cancelled';

export type OrderType = 'take_home' | 'dine_in';

export interface IOrder {
    userId: string;
    restaurantId: string;
    addressId?: string;
    orderType?: OrderType;
    totalAmount: number;
    status: OrderStatus;
}

export interface IOrderedItem {
    userId: string;
    orderId: string;
    menuItemId: string;
    menuItemPrice: number;
}

export interface ICheckoutResponse {
    stripePaymentUrl?: string;
    paymentMethod?: PaymentMethodType;
    orderType?: OrderType;
    orderId?: string;
}

export interface IVerifyPaymentResponse {
    verified: boolean;
    paymentStatus: string;
    orderId: string;
    status: OrderStatus;
    totalAmount: number;
}

export interface IOrdersResponse extends Omit<IOrder, 'userId' | 'restaurantId' | 'cartId' | 'addressId'> {
    _id: string;
    userId: string | IUser;
    restaurantId: string | IRestaurantResponse;
    addressId: string;
}

export interface OrderItem {
    name: string;
    price: number;
    quantity: number;
    imageUrl: string;
}

export interface IRestaurantOrder {
    _id: string;
    userDetails: Pick<IUser, 'name' | 'email' | 'phone'>;
    restaurantDetails: Pick<IUser, 'name' | 'email' | 'phone'>;
    address?: IAddress;
    status: OrderStatus;
    orderType?: OrderType;
    paymentMethod?: PaymentMethodType;
    paymentStatus?: 'pending' | 'paid' | 'failed' | 'expired';
    paidAt?: string;
    cashPayerContact?: string;
    createdAt: string;
    orderedItems: OrderItem[];
    totalAmount: number;
}

export interface IPendingCashOrder {
    _id: string;
    orderType: OrderType;
    totalAmount: number;
    status: OrderStatus;
    paymentMethod: PaymentMethodType;
    paymentStatus: 'pending' | 'paid' | 'failed' | 'expired';
    createdAt: string;
    items: { name: string; menuItemPrice: number; quantity: number }[];
    customer: {
        name: string;
        email: string;
        phone: string;
    };
}

export interface ICreateCashOrderPayload {
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    orderType?: OrderType;
    items: { menuItemId: string; quantity: number }[];
}

export type Orders = {
    orders: IRestaurantOrder[];
    numberOfPages: number;
};
