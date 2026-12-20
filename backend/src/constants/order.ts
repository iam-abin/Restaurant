import { OrderStatus } from '../types';

export const PAID_FULFILLABLE_ORDER_STATUSES: OrderStatus[] = [
    OrderStatus.CONFIRMED,
    OrderStatus.PREPARING,
    OrderStatus.DELIVERED,
];

export const USER_VISIBLE_ORDER_STATUSES: OrderStatus[] = [
    ...PAID_FULFILLABLE_ORDER_STATUSES,
    OrderStatus.FAILED,
];

export const ALLOWED_ORDER_STATUSES = [OrderStatus.PREPARING, OrderStatus.DELIVERED] as const;
