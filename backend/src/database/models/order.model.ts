import mongoose, { Document, Schema, Types } from 'mongoose';
import {
    IOrder,
    IOrderSnapshotItem,
    OrderStatus,
    OrderType,
    PaymentMethodType,
    PaymentStatus,
} from '../../types';
import { omitDocFields } from '../../utils';
import { IUserDocument } from './user.model';
import { IRestaurantDocument } from './restaurant.model';

export interface IOrderDocument
    extends Document,
        Omit<IOrder, 'userId' | 'restaurantId' | 'cartId' | 'addressId' | 'cashCollectedBy' | 'items'> {
    _id: Types.ObjectId;
    userId?: Types.ObjectId | IUserDocument;
    restaurantId: Types.ObjectId | IRestaurantDocument;
    addressId?: Types.ObjectId;
    orderType: OrderType;
    paymentMethod: PaymentMethodType;
    cashCollectedBy?: Types.ObjectId;
    paymentStatus: PaymentStatus;
    stripeSessionId?: string;
    stripePaymentIntentId?: string;
    paidAt?: Date;
    createdAt?: Date;
    updatedAt?: Date;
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

const customerDetailsSchema = new Schema(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, trim: true, lowercase: true, required: false },
        phone: { type: String, trim: true, required: false },
    },
    { _id: false },
);

const orderSchema = new Schema<IOrderDocument>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: false,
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
            required: false,
        },
        orderType: {
            type: String,
            required: true,
            default: 'take_home',
            enum: ['take_home', 'dine_in'],
            index: true,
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
            unique: true,
            sparse: true,
        },
        stripePaymentIntentId: {
            type: String,
            required: false,
            unique: true,
            sparse: true,
        },
        paidAt: {
            type: Date,
            required: false,
        },
        cashCollectedBy: {
            type: Schema.Types.ObjectId,
            ref: 'CompanyUser',
            required: false,
        },
        cashPayerContact: {
            type: String,
            trim: true,
            required: false,
        },
        customerDetails: {
            type: customerDetailsSchema,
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

orderSchema.index(
    { userId: 1, restaurantId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            userId: { $exists: true },
            status: OrderStatus.PENDING,
            paymentMethod: 'stripe',
            paymentStatus: 'pending',
        },
    },
);

export const OrderModel = mongoose.model<IOrderDocument>('Order', orderSchema);
