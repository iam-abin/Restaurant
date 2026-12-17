import Stripe from 'stripe';
import {
    IAddressDocument,
    ICartDocument,
    IMenuDocument,
    IOrderDocument,
    IRestaurantDocument,
} from '../database/models';
import {
    AddressRepository,
    BranchMenuOverrideRepository,
    OrderRepository,
    RestaurantRepository,
    UserRepository,
} from '../database/repositories';
import { BadRequestError, ForbiddenError } from '../errors';
import { stripeInstance } from '../config/stripe';
import { appConfig } from '../config/app-config';
import { APPLICATION_NAME } from '../constants';
import { enqueueOrderReceiptEmail } from '../queues';
import { IOrderReceiptLineItem } from '../templates/orderReceiptEmail';
import {
    IOrderedItem,
    IOrderSnapshotItem,
    IStripeLintItems,
    OrderStatus,
    PaymentMethodType,
    PaymentStatus,
} from '../types';
import { winstonLogError } from '../utils';

export const STRIPE_CHECKOUT_TTL_SECONDS = 30 * 60;
export const MINIMUM_STRIPE_INR_PAISE = 50;

export const extractDocId = (value: unknown): string => {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && '_id' in value && value._id) {
        return String((value as { _id: unknown })._id);
    }
    return String(value);
};

export const isValidHttpUrl = (url?: string): url is string =>
    Boolean(url && /^https?:\/\/.+/i.test(url.trim()));

export const resolveFrontendBaseUrl = (requestedOrigin?: string): string => {
    const normalizedRequested = requestedOrigin?.trim().replace(/\/+$/, '');
    const normalizedAllowed = appConfig.FRONTEND_URLS.map((url) => url.trim().replace(/\/+$/, '')).filter(
        Boolean,
    );

    if (normalizedRequested && normalizedAllowed.includes(normalizedRequested)) {
        return normalizedRequested;
    }
    if (normalizedAllowed.length > 0) {
        return normalizedAllowed[0];
    }
    if (appConfig.PAYMENT_SUCCESS_URL) {
        try {
            return new URL(appConfig.PAYMENT_SUCCESS_URL).origin;
        } catch {
            // Fall through to default
        }
    }
    return 'http://localhost:5000';
};

export const areOrderSnapshotsEqual = (
    existingItems: IOrderSnapshotItem[] = [],
    nextItems: IOrderSnapshotItem[] = [],
): boolean => {
    if (existingItems.length !== nextItems.length) return false;
    const toKey = (item: IOrderSnapshotItem): string =>
        `${item.menuItemId}:${item.quantity}:${Math.round(item.menuItemPrice * 100)}`;
    const existingKeys = existingItems.map(toKey).sort();
    const nextKeys = nextItems.map(toKey).sort();
    return existingKeys.every((key, index) => key === nextKeys[index]);
};

export const findClosedMenuItems = (
    cartItems: ICartDocument[],
    branchClosedMenuIds: Set<string>,
): string[] => {
    return cartItems
        .filter((cartItem: ICartDocument) => {
            const menuItem = cartItem.itemId as IMenuDocument;
            if (!menuItem) return true;
            return (
                menuItem.isClosed || (menuItem.isGlobal && branchClosedMenuIds.has(menuItem._id.toString()))
            );
        })
        .map((cartItem: ICartDocument) => (cartItem.itemId as IMenuDocument)?.name || 'Unknown Item');
};

export const resolveEffectiveUnitPrice = (menuItem: IMenuDocument): number => {
    const rawPrice =
        menuItem.salePrice !== undefined && menuItem.salePrice !== null ? menuItem.salePrice : menuItem.price;
    if (!Number.isFinite(rawPrice) || rawPrice <= 0) {
        throw new BadRequestError(`Invalid price configured for item "${menuItem.name}"`);
    }
    return rawPrice;
};

export const calculateOrderTotalAmount = (cartItems: ICartDocument[]): number => {
    if (cartItems.length === 0) throw new BadRequestError('Cart is empty');

    const totalPaise = cartItems.reduce((acc: number, currItem: ICartDocument) => {
        const unitPaise = Math.round(resolveEffectiveUnitPrice(currItem.itemId as IMenuDocument) * 100);
        return acc + unitPaise * currItem.quantity;
    }, 0);

    return Number((totalPaise / 100).toFixed(2));
};

export const buildOrderSnapshotItems = (cartItems: ICartDocument[]): IOrderSnapshotItem[] => {
    return cartItems.map((item) => {
        const menuItem = item.itemId as IMenuDocument;
        return {
            menuItemId: menuItem._id.toString(),
            name: menuItem.name,
            menuItemPrice: resolveEffectiveUnitPrice(menuItem),
            quantity: item.quantity,
            imageUrl: menuItem.imageUrl,
        };
    });
};

export const assertPaidSessionAmountMatches = (
    checkoutSession: Stripe.Checkout.Session,
    orderTotalAmount: number,
): void => {
    if (typeof checkoutSession.amount_total !== 'number') return;
    const expectedPaise = Math.round(orderTotalAmount * 100);
    if (Math.abs(checkoutSession.amount_total - expectedPaise) > 1) {
        throw new BadRequestError('Paid amount mismatch detected for order');
    }
};

export const buildPaidOrderUpdatePayload = (
    checkoutSession: Stripe.Checkout.Session,
    targetStatus: OrderStatus,
) => {
    const stripePaymentIntentId =
        typeof checkoutSession.payment_intent === 'string'
            ? checkoutSession.payment_intent
            : checkoutSession.payment_intent?.id;

    return {
        status: targetStatus,
        paymentStatus: 'paid' as const,
        stripeSessionId: checkoutSession.id,
        ...(stripePaymentIntentId ? { stripePaymentIntentId } : {}),
        paidAt: new Date(),
    };
};

export const mapSnapshotItemsToOrderedItems = (
    items: IOrderSnapshotItem[],
    orderId: string,
    restaurantId: string,
    userId: string,
): IOrderedItem[] => {
    return items.map((item) => ({
        userId,
        orderId,
        restaurantId,
        menuItemId: item.menuItemId,
        menuItemPrice: item.menuItemPrice,
        quantity: item.quantity,
    }));
};

export const extractGlobalMenuIdsFromCart = (cartItems: ICartDocument[]): string[] =>
    cartItems
        .map((cartItem) => cartItem.itemId as IMenuDocument)
        .filter((menuItem) => menuItem?.isGlobal)
        .map((menuItem) => menuItem._id.toString());

export const mapCartItemsToOrderedItems = (
    cartItems: ICartDocument[],
    orderId: string,
    restaurantId: string,
    userId: string,
): IOrderedItem[] => {
    return cartItems.map((item) => {
        const menuItem = item.itemId as IMenuDocument;
        return {
            userId,
            orderId,
            restaurantId,
            quantity: item.quantity,
            menuItemId: menuItem._id.toString(),
            menuItemPrice: resolveEffectiveUnitPrice(menuItem),
        };
    });
};

export const buildStripeLineItems = (cartItems: ICartDocument[]): IStripeLintItems[] => {
    return cartItems.map((cartItem: ICartDocument) => {
        const menuItem = cartItem.itemId as IMenuDocument;
        const unitPaise = Math.round(resolveEffectiveUnitPrice(menuItem) * 100);
        return {
            price_data: {
                currency: 'inr',
                product_data: {
                    name: menuItem.name,
                    ...(isValidHttpUrl(menuItem.imageUrl) ? { images: [menuItem.imageUrl] } : {}),
                },
                unit_amount: unitPaise,
            },
            quantity: cartItem.quantity,
        };
    });
};

export const createStripeCheckoutSession = async (params: {
    lineItems: IStripeLintItems[];
    orderId: string;
    userId: string;
    restaurantId: string;
    successUrl: string;
    cancelUrl: string;
}): Promise<Stripe.Checkout.Session> => {
    return await stripeInstance.checkout.sessions.create(
        {
            payment_method_types: ['card'],
            line_items: params.lineItems,
            mode: 'payment',
            client_reference_id: params.orderId,
            expires_at: Math.floor(Date.now() / 1000) + STRIPE_CHECKOUT_TTL_SECONDS,
            success_url: params.successUrl,
            cancel_url: params.cancelUrl,
            metadata: {
                orderId: params.orderId,
                userId: params.userId,
                restaurantId: params.restaurantId,
            },
        },
        {
            idempotencyKey: `checkout-${params.orderId}`,
        },
    );
};

export const retrieveStripeSessionSafely = async (
    sessionId: string,
): Promise<Stripe.Checkout.Session | null> => {
    return stripeInstance.checkout.sessions.retrieve(sessionId).catch(() => null);
};

export const expireStripeSessionSafely = async (sessionId: string): Promise<void> => {
    await stripeInstance.checkout.sessions.expire(sessionId).catch(() => undefined);
};

export const constructStripeWebhookEvent = (
    requestBody: Buffer,
    stripeSignature: string | Buffer | Array<string> | undefined,
    webhookEndPointSecret: string,
): Stripe.Event => {
    if (!webhookEndPointSecret) {
        throw new BadRequestError('Stripe webhook endpoint secret is not configured');
    }
    if (!stripeSignature || (Array.isArray(stripeSignature) && stripeSignature.length === 0)) {
        throw new BadRequestError('Missing Stripe webhook signature');
    }
    try {
        return stripeInstance.webhooks.constructEvent(requestBody, stripeSignature, webhookEndPointSecret);
    } catch {
        throw new BadRequestError('Invalid Stripe webhook signature');
    }
};

export const retrieveStripeSessionStrict = async (
    sessionId: string,
): Promise<Stripe.Checkout.Session | null> => {
    return stripeInstance.checkout.sessions.retrieve(sessionId).catch(() => null);
};

export const buildVerifySessionResult = (
    verified: boolean,
    paymentStatus: string,
    orderId: string,
    status: OrderStatus,
    totalAmount: number,
) => ({ verified, paymentStatus, orderId, status, totalAmount });

export const assertNoClosedMenuItems = (
    cartItems: ICartDocument[],
    branchClosedMenuIds: Set<string>,
): void => {
    const closedMenuItems = findClosedMenuItems(cartItems, branchClosedMenuIds);
    if (!closedMenuItems.length) return;
    const isSingle = closedMenuItems.length === 1;
    throw new BadRequestError(
        `${closedMenuItems.join(', ')} ${isSingle ? 'is a' : 'are'} closed item${isSingle ? '.' : 's.'} ` +
            `Remove ${isSingle ? 'it' : 'them'} from cart to proceed`,
    );
};

export const assertBranchOrderAccess = async (
    restaurantRepository: RestaurantRepository,
    restaurant: Pick<IRestaurantDocument, '_id' | 'ownerId'>,
    actorId: string,
    forbiddenMessage: string,
): Promise<void> => {
    const userBranch = await restaurantRepository.findRestaurantForCompanyUser(actorId);
    const ownerMatch = extractDocId(restaurant.ownerId) === actorId;
    const staffBranchMatch = userBranch?._id.toString() === restaurant._id.toString();
    if (!ownerMatch && !staffBranchMatch) {
        throw new ForbiddenError(forbiddenMessage);
    }
};

export const findBranchClosedMenuIds = async (
    branchMenuOverrideRepository: BranchMenuOverrideRepository,
    restaurantId: string,
    cartItems: ICartDocument[],
): Promise<Set<string>> => {
    const globalMenuIds = extractGlobalMenuIdsFromCart(cartItems);
    if (globalMenuIds.length === 0) return new Set<string>();
    const overrides = await branchMenuOverrideRepository.findByRestaurantAndMenuIds(
        restaurantId,
        globalMenuIds,
    );
    return new Set(
        overrides.filter((override) => override.isClosed).map((override) => override.menuItemId.toString()),
    );
};

export const markPendingOrderTerminalInDb = async (
    orderRepository: OrderRepository,
    checkoutSession: Stripe.Checkout.Session,
    terminalStatus: OrderStatus.CANCELLED | OrderStatus.FAILED,
    paymentStatus: Extract<PaymentStatus, 'expired' | 'failed'>,
): Promise<IOrderDocument | null> => {
    const orderId = checkoutSession.metadata?.orderId || checkoutSession.client_reference_id;
    if (!orderId) return null;

    const order = await orderRepository.findOrderById(orderId);
    if (!order || order.paymentStatus === 'paid' || order.status !== OrderStatus.PENDING) {
        return order;
    }

    return await orderRepository.updateOrderPaymentDetails(orderId, {
        status: terminalStatus,
        paymentStatus,
        stripeSessionId: checkoutSession.id,
    });
};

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
    userId: string;
    restaurantId: string;
    restaurantName?: string;
    deliveryAddress?: string;
    paymentMethod: PaymentMethodType;
    paymentStatus: string;
    totalAmount: number;
    placedAt?: Date | string;
    items: IOrderReceiptLineItem[];
    userRepository?: UserRepository;
    addressRepository?: AddressRepository;
    restaurantRepository?: RestaurantRepository;
}

export const dispatchOrderReceiptEmailJob = async (params: IDispatchOrderReceiptParams): Promise<void> => {
    try {
        if (!params.userRepository || !params.userId) return;

        const user = await params.userRepository.findUserById(params.userId);
        const recipientEmail = user?.email?.trim();
        if (!recipientEmail) return;

        let branchName = params.restaurantName?.trim();
        if (!branchName && params.restaurantRepository && params.restaurantId) {
            const restaurant = await params.restaurantRepository.findRestaurantById(params.restaurantId);
            branchName = restaurant?.name?.trim();
        }

        let deliveryAddress = params.deliveryAddress?.trim();
        if (!deliveryAddress && params.addressRepository) {
            const address = await params.addressRepository.findAddressByUserId(params.userId);
            deliveryAddress = formatOrderDeliveryAddress(address);
        }

        await enqueueOrderReceiptEmail({
            orderId: params.orderId,
            customerName: user?.name?.trim() || 'Customer',
            recipientEmail,
            branchName: branchName || APPLICATION_NAME,
            ...(deliveryAddress ? { deliveryAddress } : {}),
            paymentMethod: params.paymentMethod,
            paymentStatus: params.paymentStatus,
            totalAmount: params.totalAmount,
            placedAt: params.placedAt ? new Date(params.placedAt).toISOString() : new Date().toISOString(),
            items: params.items,
        });
    } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        winstonLogError(error, `Failed to dispatch order receipt email for order ${params.orderId}`);
    }
};

export const dispatchCodOrderReceipt = async (
    codOrder: IOrderDocument,
    restaurant: IRestaurantDocument,
    address: IAddressDocument,
    snapshotItems: IOrderSnapshotItem[],
    userRepository?: UserRepository,
): Promise<void> => {
    await dispatchOrderReceiptEmailJob({
        orderId: codOrder._id.toString(),
        userId: extractDocId(codOrder.userId),
        restaurantId: restaurant._id.toString(),
        restaurantName: restaurant.name,
        deliveryAddress: formatOrderDeliveryAddress(address),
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
