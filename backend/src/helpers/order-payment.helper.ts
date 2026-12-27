import Stripe from 'stripe';
import { ClientSession } from 'mongoose';
import { ICartDocument, IMenuDocument, IOrderDocument, IRestaurantDocument } from '../database/models';
import {
    BranchMenuOverrideRepository,
    CartRepository,
    OrderedItemRepository,
    OrderRepository,
    RestaurantRepository,
    WebhookEventRepository,
} from '../database/repositories';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors';
import { stripeInstance } from '../config/stripe';
import { appConfig } from '../config/app-config';
import { IOrderReceiptLineItem } from '../templates/order-receipt-email';
import {
    IOrderedItem,
    IOrderSnapshotItem,
    IStripeLintItems,
    OrderStatus,
    OrderType,
    PaymentStatus,
} from '../types';
import { STRIPE_CHECKOUT_TTL_SECONDS } from '../constants';
import { mapCartItemsToReceiptItems, mapSnapshotItemsToReceiptItems } from './order-receipt.helper';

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

export const assertCartItemsBelongToRestaurant = (cartItems: ICartDocument[], restaurantId: string): void => {
    for (const cartItem of cartItems) {
        const menuItem = cartItem.itemId as IMenuDocument | null;
        if (!menuItem) {
            throw new BadRequestError('Cart contains an unavailable item');
        }
        if (!menuItem.isGlobal && menuItem.restaurantId?.toString() !== restaurantId) {
            throw new BadRequestError(
                `Item "${menuItem.name || 'MenuItem'}" does not belong to the selected branch`,
            );
        }
    }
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
    userId?: string,
): IOrderedItem[] => {
    return items.map((item) => ({
        ...(userId ? { userId } : {}),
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

export const persistFulfilledOrderItems = async (params: {
    order: IOrderDocument;
    resolvedOrderId: string;
    restaurantId: string;
    userId: string;
    orderedItemRepository: OrderedItemRepository;
    cartRepository: CartRepository;
    session: ClientSession;
}): Promise<IOrderReceiptLineItem[]> => {
    let receiptItems = mapSnapshotItemsToReceiptItems(params.order.items);
    const itemsAlreadyPersisted = await params.orderedItemRepository.existsByOrderId(
        params.resolvedOrderId,
        params.session,
    );
    if (itemsAlreadyPersisted) return receiptItems;

    let orderedItems: IOrderedItem[] = [];
    if (Array.isArray(params.order.items) && params.order.items.length > 0) {
        orderedItems = mapSnapshotItemsToOrderedItems(
            params.order.items,
            params.resolvedOrderId,
            params.restaurantId,
            params.userId,
        );
    } else {
        const cartItems = await params.cartRepository.findCartItemsByRestaurant({
            userId: params.userId,
            restaurantId: params.restaurantId,
            session: params.session,
        });
        if (cartItems.length === 0) {
            throw new NotFoundError('Must contain cart items to place order');
        }
        receiptItems = mapCartItemsToReceiptItems(cartItems);
        orderedItems = mapCartItemsToOrderedItems(
            cartItems,
            params.resolvedOrderId,
            params.restaurantId,
            params.userId,
        );
    }

    await params.orderedItemRepository.createOrderedItem(orderedItems, params.session);
    return receiptItems;
};

export const reuseOrExpirePendingStripeOrder = async (params: {
    orderRepository: OrderRepository;
    userId: string;
    restaurantId: string;
    totalAmount: number;
    orderType: OrderType;
    snapshotItems: IOrderSnapshotItem[];
    fulfillPaidOrder: (session: Stripe.Checkout.Session, targetStatus: OrderStatus) => Promise<unknown>;
}): Promise<{
    stripePaymentUrl: string;
    orderId: string;
    paymentMethod: 'stripe';
    orderType: OrderType;
} | null> => {
    const existingPendingOrder = await params.orderRepository.findLatestPendingOrderByUserAndRestaurant?.(
        params.userId,
        params.restaurantId,
    );
    if (!existingPendingOrder?.stripeSessionId) return null;

    const existingOrderId = existingPendingOrder._id.toString();
    const existingSession = await retrieveStripeSessionSafely(existingPendingOrder.stripeSessionId);
    if (existingSession?.payment_status === 'paid') {
        await params.fulfillPaidOrder(existingSession, OrderStatus.CONFIRMED);
        throw new BadRequestError(
            'Your previous payment for this order was already completed. Please check My Orders.',
        );
    }

    const sameOrderItems =
        existingPendingOrder.totalAmount === params.totalAmount &&
        (existingPendingOrder.orderType ?? 'take_home') === params.orderType &&
        areOrderSnapshotsEqual(existingPendingOrder.items, params.snapshotItems);
    if (existingSession?.status === 'open' && existingSession.url && sameOrderItems) {
        return {
            stripePaymentUrl: existingSession.url,
            orderId: existingOrderId,
            paymentMethod: 'stripe',
            orderType: params.orderType,
        };
    }

    if (existingSession?.status === 'open') {
        await expireStripeSessionSafely(existingPendingOrder.stripeSessionId);
    }
    await params.orderRepository
        .updateOrderPaymentDetails(existingOrderId, {
            status: OrderStatus.CANCELLED,
            paymentStatus: 'expired',
        })
        .catch(() => undefined);

    return null;
};

export const handleStripeWebhookEventIdempotently = async (params: {
    event: Stripe.Event;
    webhookEventRepository?: WebhookEventRepository;
    orderRepository: OrderRepository;
    processEvent: () => Promise<IOrderDocument | null>;
}): Promise<IOrderDocument | null> => {
    const eventId = params.event?.id;
    if (!params.webhookEventRepository || !eventId) {
        return await params.processEvent();
    }

    const claim = await params.webhookEventRepository.claimEvent(eventId, params.event.type);
    if (!claim.claimed) {
        if (claim.orderId) {
            return await params.orderRepository.findOrderById(claim.orderId);
        }
        const sessionObj = params.event.data?.object as Stripe.Checkout.Session | undefined;
        const fallbackOrderId = sessionObj?.metadata?.orderId || sessionObj?.client_reference_id;
        return fallbackOrderId ? await params.orderRepository.findOrderById(fallbackOrderId) : null;
    }

    try {
        const result = await params.processEvent();
        await params.webhookEventRepository
            .markProcessed(eventId, result?._id?.toString())
            .catch(() => undefined);
        return result;
    } catch (error) {
        await params.webhookEventRepository.releaseClaim(eventId).catch(() => undefined);
        throw error;
    }
};
