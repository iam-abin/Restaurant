import mongoose, { Document, Schema, Types } from 'mongoose';
import { IOrder, IOrderSnapshotItem, OrderStatus, PaymentMethodType, PaymentStatus } from '../../types';
import { omitDocFields } from '../../utils';
import { IUserDocument } from './user.model';
import { IRestaurantDocument } from './restaurant.model';

export interface IOrderDocument
    extends Document,
        Omit<IOrder, 'userId' | 'restaurantId' | 'cartId' | 'addressId' | 'items'> {
    _id: Types.ObjectId;
    userId: Types.ObjectId | IUserDocument;
    restaurantId: Types.ObjectId | IRestaurantDocument;
    addressId: Types.ObjectId;
    paymentMethod: PaymentMethodType;
    paymentStatus: PaymentStatus;
    stripeSessionId?: string;
    stripePaymentIntentId?: string;
    paidAt?: Date;
    items: IOrderSnapshotItem[];
}

const orderSnapshotItemSchema = new Schema<IOrderSnapshotItem>(
    {
        menuItemId: { type: String, required: true },
        name: { type: String, required: true },
        menuItemPrice: { type: Number, required: true },
        quantity: { type: Number, required: true },
        imageUrl: { type: String, required: false },
    },
    { _id: false },
);

const orderSchema = new Schema<IOrderDocument>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        restaurantId: {
            type: Schema.Types.ObjectId,
            ref: 'Restaurant',
            required: true,
            index: true,
        },
        addressId: {
            type: Schema.Types.ObjectId,
            ref: 'Address',
            required: true,
        },
        totalAmount: {
            type: Number,
            required: true,
        },
        status: {
            type: String,
            required: true,
            enum: [
                OrderStatus.PENDING,
                OrderStatus.CONFIRMED,
                OrderStatus.PREPARING,
                OrderStatus.OUT_FOR_DELIVERY,
                OrderStatus.DELIVERED,
                OrderStatus.FAILED,
                OrderStatus.CANCELLED,
            ],
        },
        paymentMethod: {
            type: String,
            required: true,
            default: 'stripe',
            enum: ['stripe', 'cod'],
        },
        paymentStatus: {
            type: String,
            required: true,
            default: 'pending',
            enum: ['pending', 'paid', 'failed', 'expired'],
            index: true,
        },
        stripeSessionId: {
            type: String,
            required: false,
            index: true,
            sparse: true,
        },
        stripePaymentIntentId: {
            type: String,
            required: false,
            index: true,
            sparse: true,
        },
        paidAt: {
            type: Date,
            required: false,
        },
        items: {
            type: [orderSnapshotItemSchema],
            default: [],
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform: omitDocFields,
        },
    },
);

export const OrderModel = mongoose.model<IOrderDocument>('Order', orderSchema);
