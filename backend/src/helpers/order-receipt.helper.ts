import {
    IAddressDocument,
    ICartDocument,
    IMenuDocument,
    IOrderDocument,
    IRestaurantDocument,
} from '../database/models';
import { AddressRepository, RestaurantRepository, UserRepository } from '../database/repositories';
import { APPLICATION_NAME } from '../constants';
import { enqueueOrderReceiptEmail } from '../queues';
import { IOrderReceiptLineItem, getOrderReceiptEmailTemplate } from '../templates/order-receipt-email';
import { IOrderSnapshotItem, NodeEnvironment, OrderType, PaymentMethodType } from '../types';
import { checkNodeEnvironment, sendEmail, winstonLogError } from '../utils';
import { extractDocId, resolveEffectiveUnitPrice } from './order-payment.helper';

export const formatOrderDeliveryAddress = (
    address?: Pick<IAddressDocument, 'address' | 'city' | 'country'> | null,
): string | undefined => {
    if (!address) return undefined;
    const parts = [address.address, address.city, address.country]
        .map((part) => (typeof part === 'string' ? part.trim() : ''))
        .filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : undefined;
};

export const mapSnapshotItemsToReceiptItems = (items: IOrderSnapshotItem[] = []): IOrderReceiptLineItem[] => {
    return items.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.menuItemPrice,
    }));
};

export const mapCartItemsToReceiptItems = (cartItems: ICartDocument[] = []): IOrderReceiptLineItem[] => {
    return cartItems.map((cartItem) => {
        const menuItem = cartItem.itemId as IMenuDocument;
        return {
            name: menuItem?.name || 'Item',
            quantity: cartItem.quantity,
            unitPrice: menuItem ? resolveEffectiveUnitPrice(menuItem) : 0,
        };
    });
};

export interface IDispatchOrderReceiptParams {
    orderId: string;
    userId?: string;
    recipientEmail?: string;
    customerName?: string;
    restaurantId: string;
    restaurantName?: string;
    orderType?: OrderType;
    paymentMethod: PaymentMethodType;
    paymentStatus: string;
    totalAmount: number;
    placedAt?: Date | string;
    items: IOrderReceiptLineItem[];
    userRepository?: UserRepository;
    addressRepository?: AddressRepository;
    restaurantRepository?: RestaurantRepository;
    jobIdOverride?: string;
}

export const dispatchOrderReceiptEmailJob = async (params: IDispatchOrderReceiptParams): Promise<void> => {
    try {
        const user =
            params.userRepository && params.userId
                ? await params.userRepository.findUserById(params.userId)
                : null;
        const recipientEmail = params.recipientEmail?.trim() || user?.email?.trim();
        if (!recipientEmail) return;

        const customerName = params.customerName?.trim() || user?.name?.trim() || 'Customer';

        let branchName = params.restaurantName?.trim();
        if (!branchName && params.restaurantRepository && params.restaurantId) {
            const restaurant = await params.restaurantRepository.findRestaurantById(params.restaurantId);
            branchName = restaurant?.name?.trim();
        }

        const emailPayload = {
            orderId: params.orderId,
            customerName,
            recipientEmail,
            branchName: branchName || APPLICATION_NAME,
            orderType: params.orderType ?? 'take_home',
            paymentMethod: params.paymentMethod,
            paymentStatus: params.paymentStatus,
            totalAmount: params.totalAmount,
            placedAt: params.placedAt ? new Date(params.placedAt).toISOString() : new Date().toISOString(),
            items: params.items,
        };

        const queued = params.jobIdOverride
            ? await enqueueOrderReceiptEmail(emailPayload, undefined, params.jobIdOverride)
            : await enqueueOrderReceiptEmail(emailPayload);
        if (
            !queued &&
            !checkNodeEnvironment(NodeEnvironment.TEST) &&
            process.env.NODE_ENV !== NodeEnvironment.TEST
        ) {
            await sendEmail(recipientEmail, getOrderReceiptEmailTemplate(emailPayload));
        }
    } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        winstonLogError(error, `Failed to dispatch order receipt email for order ${params.orderId}`);
    }
};

export const dispatchCodOrderReceipt = async (
    codOrder: IOrderDocument,
    restaurant: IRestaurantDocument,
    _address: IAddressDocument | null,
    snapshotItems: IOrderSnapshotItem[],
    userRepository?: UserRepository,
): Promise<void> => {
    await dispatchOrderReceiptEmailJob({
        orderId: codOrder._id.toString(),
        userId: extractDocId(codOrder.userId),
        restaurantId: restaurant._id.toString(),
        restaurantName: restaurant.name,
        orderType: codOrder.orderType ?? 'take_home',
        paymentMethod: 'cod',
        paymentStatus: 'pending',
        totalAmount: codOrder.totalAmount,
        placedAt: codOrder.createdAt,
        items: mapSnapshotItemsToReceiptItems(snapshotItems),
        userRepository,
    });
};

export const dispatchStripeOrderReceipt = async (
    context: {
        order: IOrderDocument;
        claimedOrder: IOrderDocument;
        userId: string;
        restaurantId: string;
        receiptItems: IOrderReceiptLineItem[];
    },
    deps: {
        userRepository?: UserRepository;
        addressRepository?: AddressRepository;
        restaurantRepository?: RestaurantRepository;
    },
): Promise<void> => {
    await dispatchOrderReceiptEmailJob({
        orderId: context.claimedOrder._id.toString(),
        userId: context.userId,
        restaurantId: context.restaurantId,
        restaurantName: (context.order.restaurantId as IRestaurantDocument)?.name,
        orderType: context.claimedOrder.orderType ?? context.order.orderType ?? 'take_home',
        paymentMethod: 'stripe',
        paymentStatus: 'paid',
        totalAmount: context.claimedOrder.totalAmount,
        placedAt: context.claimedOrder.paidAt || context.claimedOrder.createdAt,
        items: context.receiptItems,
        userRepository: deps.userRepository,
        addressRepository: deps.addressRepository,
        restaurantRepository: deps.restaurantRepository,
    });
};
