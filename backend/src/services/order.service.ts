import Stripe from 'stripe';
import { autoInjectable } from 'tsyringe';
import { GetRestaurantOrders, IOrder, IOrderedItem, Orders, OrderStatus, PaymentStatus } from '../types';
import {
    AddressRepository,
    BranchMenuOverrideRepository,
    CartRepository,
    OrderRepository,
    OrderedItemRepository,
    RestaurantRepository,
} from '../database/repositories';
import {
    IAddressDocument,
    ICartDocument,
    IMenuDocument,
    IOrderDocument,
    IRestaurantDocument,
    IUserDocument,
} from '../database/models';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors';
import { stripeInstance } from '../config/stripe';
import { appConfig } from '../config/app-config';
import { executeTransaction, getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import {
    areOrderSnapshotsEqual,
    buildOrderSnapshotItems,
    buildStripeLineItems,
    calculateOrderTotalAmount,
    createStripeCheckoutSession,
    extractDocId,
    mapCartItemsToOrderedItems,
    MINIMUM_STRIPE_INR_PAISE,
    resolveFrontendBaseUrl,
} from './order-payment.helper';

export interface IVerifyCheckoutSessionResult {
    verified: boolean;
    paymentStatus: string;
    orderId: string;
    status: OrderStatus;
    totalAmount: number;
}

@autoInjectable()
export class OrderService {
    constructor(
        private readonly orderRepository: OrderRepository,
        private readonly orderedItemRepository: OrderedItemRepository,
        private readonly restaurantRepository: RestaurantRepository,
        private readonly cartRepository: CartRepository,
        private readonly addressRepository: AddressRepository,
        private readonly branchMenuOverrideRepository: BranchMenuOverrideRepository,
    ) {}

    public createOrder = async (
        userId: string,
        orderData: Pick<IOrder, 'restaurantId'> & { frontendOrigin?: string },
    ): Promise<{ stripePaymentUrl: string; orderId: string }> => {
        const { restaurantId, frontendOrigin } = orderData;

        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantById(restaurantId);
        if (!restaurant) throw new BadRequestError('Restaurant does not exist');
        if (restaurant.isBlocked) {
            throw new BadRequestError('This restaurant branch is currently unavailable');
        }

        const [cartItems, address]: [ICartDocument[], IAddressDocument | null] = await Promise.all([
            this.cartRepository.findCartItemsByRestaurant({ userId, restaurantId }),
            this.addressRepository.findAddressByUserId(userId),
        ]);

        if (cartItems.length === 0) throw new BadRequestError('Must contain cart items to place order');

        const branchClosedMenuIds = await this.findBranchClosedMenuIds(restaurantId, cartItems);
        const closedMenuItems: string[] = this.findClosedMenuItems(cartItems, branchClosedMenuIds);
        if (closedMenuItems.length) {
            const isLengthOne: boolean = closedMenuItems.length === 1;
            throw new BadRequestError(
                `${closedMenuItems.join(', ')} ${isLengthOne ? 'is a' : 'are'} closed item${isLengthOne ? '.' : 's.'} ` +
                    `Remove ${isLengthOne ? 'it' : 'them'} from cart to proceed`,
            );
        }

        if (!address) throw new BadRequestError('Must fill address details');

        const snapshotItems = buildOrderSnapshotItems(cartItems);
        const totalAmount = calculateOrderTotalAmount(cartItems);
        if (Math.round(totalAmount * 100) < MINIMUM_STRIPE_INR_PAISE) {
            throw new BadRequestError('Order total must be at least ₹0.50 for online payment');
        }

        const existingPendingOrder = await this.orderRepository.findLatestPendingOrderByUserAndRestaurant?.(
            userId,
            restaurantId,
        );
        if (existingPendingOrder?.stripeSessionId) {
            const existingOrderId = existingPendingOrder._id.toString();
            const existingSession = await stripeInstance.checkout.sessions
                .retrieve(existingPendingOrder.stripeSessionId)
                .catch(() => null);

            if (existingSession?.payment_status === 'paid') {
                await this.fulfillPaidOrder(existingSession, OrderStatus.CONFIRMED);
                throw new BadRequestError(
                    'Your previous payment for this order was already completed. Please check My Orders.',
                );
            }

            const sameOrderItems =
                existingPendingOrder.totalAmount === totalAmount &&
                areOrderSnapshotsEqual(existingPendingOrder.items, snapshotItems);

            if (existingSession?.status === 'open' && existingSession.url && sameOrderItems) {
                return { stripePaymentUrl: existingSession.url, orderId: existingOrderId };
            }

            if (existingSession?.status === 'open') {
                await stripeInstance.checkout.sessions
                    .expire(existingPendingOrder.stripeSessionId)
                    .catch(() => undefined);
            }
            await this.orderRepository
                .updateOrderPaymentDetails(existingOrderId, {
                    status: OrderStatus.CANCELLED,
                    paymentStatus: 'expired',
                })
                .catch(() => undefined);
        }

        const order: IOrderDocument = await this.orderRepository.createOrder({
            userId,
            restaurantId,
            addressId: address._id.toString(),
            totalAmount,
            status: OrderStatus.PENDING,
            paymentStatus: 'pending',
            items: snapshotItems,
        });

        const orderId = order._id.toString();
        const lineItems = buildStripeLineItems(cartItems);
        const baseUrl = resolveFrontendBaseUrl(frontendOrigin);

        let checkoutSession: Stripe.Checkout.Session;
        try {
            checkoutSession = await createStripeCheckoutSession({
                lineItems,
                orderId,
                userId,
                restaurantId,
                successUrl: `${baseUrl}/order/success?session_id={CHECKOUT_SESSION_ID}`,
                cancelUrl: `${baseUrl}/cart/${restaurantId}`,
            });
            if (!checkoutSession.url) {
                throw new Error('Error while creating checkout session');
            }
        } catch (error) {
            await this.orderRepository.deleteOrderById(orderId).catch(() => undefined);
            throw error;
        }

        await this.orderRepository.updateOrderPaymentDetails(orderId, {
            stripeSessionId: checkoutSession.id,
        });

        return { stripePaymentUrl: checkoutSession.url, orderId };
    };

    public getRestaurantOrders = async ({
        restaurantId,
        ownerId,
        page,
        limit,
    }: GetRestaurantOrders): Promise<Orders> => {
        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantById(restaurantId);
        if (!restaurant) throw new NotFoundError('Restaurant not found');

        const userBranch = await this.restaurantRepository.findRestaurantForCompanyUser(ownerId);
        const ownerMatch = extractDocId(restaurant.ownerId) === ownerId;
        const staffBranchMatch = userBranch?._id.toString() === restaurant._id.toString();

        if (!ownerMatch && !staffBranchMatch) {
            throw new ForbiddenError('You cannot access other restaurant orders');
        }

        const skip: number = getPaginationSkipValue(page, limit);

        const [orders, myOrdersCount]: [IOrderDocument[], number] = await Promise.all([
            this.orderRepository.findRestaurantOrders(restaurantId, skip, limit),
            this.orderRepository.countRestaurantOrders({ restaurantId }),
        ]);

        const numberOfPages: number = getPaginationTotalNumberOfPages(myOrdersCount, limit);
        return { orders, numberOfPages };
    };

    public getMyOrders = async (userId: string, page: number, limit: number): Promise<Orders> => {
        const skip: number = getPaginationSkipValue(page, limit);

        const [orders, myOrdersCount]: [IOrderDocument[], number] = await Promise.all([
            this.orderRepository.findUserOrders(userId, skip, limit),
            this.orderRepository.countUserOrders({ userId }),
        ]);

        const numberOfPages: number = getPaginationTotalNumberOfPages(myOrdersCount, limit);
        return { orders, numberOfPages };
    };

    public confirmOrder = async (
        status: OrderStatus,
        requestBody: Buffer,
        stripeSignature: string | Buffer | Array<string> | undefined,
    ): Promise<IOrderDocument | null> => {
        const webhookEndPointSecret: string = appConfig.STRIPE_WEBHOOK_ENDPOINT_SECRET;
        if (!webhookEndPointSecret) {
            throw new BadRequestError('Stripe webhook endpoint secret is not configured');
        }
        if (!stripeSignature || (Array.isArray(stripeSignature) && stripeSignature.length === 0)) {
            throw new BadRequestError('Missing Stripe webhook signature');
        }

        let event: Stripe.Event;
        try {
            event = stripeInstance.webhooks.constructEvent(
                requestBody,
                stripeSignature,
                webhookEndPointSecret,
            );
        } catch {
            throw new BadRequestError('Invalid Stripe webhook signature');
        }

        if (
            event.type === 'checkout.session.completed' ||
            event.type === 'checkout.session.async_payment_succeeded'
        ) {
            const checkoutSession = event.data.object as Stripe.Checkout.Session;
            return await this.fulfillPaidOrder(checkoutSession, status);
        }

        if (event.type === 'checkout.session.expired') {
            const checkoutSession = event.data.object as Stripe.Checkout.Session;
            return await this.markPendingOrderTerminal(checkoutSession, OrderStatus.CANCELLED, 'expired');
        }

        if (event.type === 'checkout.session.async_payment_failed') {
            const checkoutSession = event.data.object as Stripe.Checkout.Session;
            return await this.markPendingOrderTerminal(checkoutSession, OrderStatus.FAILED, 'failed');
        }

        return null;
    };

    public verifyCheckoutSession = async (
        userId: string,
        sessionId: string,
    ): Promise<IVerifyCheckoutSessionResult> => {
        if (!sessionId || !sessionId.startsWith('cs_')) {
            throw new BadRequestError('Invalid Stripe checkout session id');
        }

        let checkoutSession: Stripe.Checkout.Session;
        try {
            checkoutSession = await stripeInstance.checkout.sessions.retrieve(sessionId);
        } catch {
            throw new NotFoundError('Stripe checkout session not found');
        }

        const orderId = checkoutSession.metadata?.orderId || checkoutSession.client_reference_id;
        const order =
            (orderId ? await this.orderRepository.findOrderById(orderId) : null) ||
            (await this.orderRepository.findOrderByStripeSessionId(sessionId));

        if (!order) {
            throw new NotFoundError('Order not found');
        }

        const orderUserId = extractDocId(order.userId as IUserDocument);
        if (orderUserId !== userId) {
            throw new ForbiddenError('You cannot verify another user payment session');
        }

        if (checkoutSession.payment_status === 'paid') {
            const confirmed = await this.fulfillPaidOrder(checkoutSession, OrderStatus.CONFIRMED);
            return {
                verified: true,
                paymentStatus: 'paid',
                orderId: confirmed?._id.toString() || order._id.toString(),
                status: confirmed?.status || OrderStatus.CONFIRMED,
                totalAmount: order.totalAmount,
            };
        }

        if (checkoutSession.status === 'expired' && order.status === OrderStatus.PENDING) {
            const cancelled = await this.markPendingOrderTerminal(
                checkoutSession,
                OrderStatus.CANCELLED,
                'expired',
            );
            return {
                verified: false,
                paymentStatus: 'expired',
                orderId: order._id.toString(),
                status: cancelled?.status || OrderStatus.CANCELLED,
                totalAmount: order.totalAmount,
            };
        }

        return {
            verified: false,
            paymentStatus: checkoutSession.payment_status || order.paymentStatus || 'pending',
            orderId: order._id.toString(),
            status: order.status,
            totalAmount: order.totalAmount,
        };
    };

    public updateOrderStatus = async (
        orderId: string,
        status: OrderStatus,
        ownerId: string,
    ): Promise<IOrderDocument | null> => {
        const order: IOrderDocument | null = await this.orderRepository.findOrderById(orderId);
        if (!order) throw new NotFoundError('Order not found');

        const orderRestaurantId = extractDocId(order.restaurantId);
        const userBranch = await this.restaurantRepository.findRestaurantForCompanyUser(ownerId);
        const ownerMatch = extractDocId((order.restaurantId as IRestaurantDocument).ownerId) === ownerId;
        const staffBranchMatch = userBranch?._id.toString() === orderRestaurantId;

        if (!ownerMatch && !staffBranchMatch) {
            throw new ForbiddenError('You cannot update other restaurants order status');
        }

        if (
            order.status === OrderStatus.PENDING ||
            order.status === OrderStatus.FAILED ||
            order.status === OrderStatus.CANCELLED
        ) {
            throw new BadRequestError('Cannot update status of an unpaid or cancelled order');
        }

        const updatedOrder: IOrderDocument | null = await this.orderRepository.updateOrderStatus(
            orderId,
            status,
        );
        return updatedOrder;
    };

    private fulfillPaidOrder = async (
        checkoutSession: Stripe.Checkout.Session,
        targetStatus: OrderStatus,
    ): Promise<IOrderDocument | null> => {
        return executeTransaction(async (session) => {
            const orderId = checkoutSession.metadata?.orderId || checkoutSession.client_reference_id;
            if (!orderId) {
                throw new BadRequestError('Order ID is missing in checkout session');
            }

            const order: IOrderDocument | null =
                (await this.orderRepository.findOrderById(orderId, session)) ||
                (await this.orderRepository.findOrderByStripeSessionId(checkoutSession.id, session));
            if (!order) throw new NotFoundError('Order not found');

            if (checkoutSession.payment_status !== 'paid') {
                return order;
            }

            // Idempotent return if webhook or redirect verify already confirmed this order
            if (
                order.paymentStatus === 'paid' ||
                (order.status !== OrderStatus.PENDING &&
                    order.status !== OrderStatus.FAILED &&
                    order.status !== OrderStatus.CANCELLED)
            ) {
                return order;
            }

            if (typeof checkoutSession.amount_total === 'number') {
                const expectedPaise = Math.round(order.totalAmount * 100);
                if (Math.abs(checkoutSession.amount_total - expectedPaise) > 1) {
                    throw new BadRequestError('Paid amount mismatch detected for order');
                }
            }

            const resolvedOrderId = order._id.toString();
            const userId = extractDocId(order.userId as IUserDocument);
            const restaurantId = extractDocId(order.restaurantId as IRestaurantDocument);

            const stripePaymentIntentId =
                typeof checkoutSession.payment_intent === 'string'
                    ? checkoutSession.payment_intent
                    : checkoutSession.payment_intent?.id;

            const paymentUpdateData = {
                status: targetStatus,
                paymentStatus: 'paid' as const,
                stripeSessionId: checkoutSession.id,
                ...(stripePaymentIntentId ? { stripePaymentIntentId } : {}),
                paidAt: new Date(),
            };

            const claimedOrder = this.orderRepository.claimOrderForFulfillment
                ? await this.orderRepository.claimOrderForFulfillment(
                      resolvedOrderId,
                      paymentUpdateData,
                      session,
                  )
                : await this.orderRepository.updateOrderPaymentDetails(
                      resolvedOrderId,
                      paymentUpdateData,
                      session,
                  );

            if (!claimedOrder) {
                return (await this.orderRepository.findOrderById(resolvedOrderId, session)) || order;
            }

            const itemsAlreadyPersisted = await this.orderedItemRepository.existsByOrderId(
                resolvedOrderId,
                session,
            );
            if (!itemsAlreadyPersisted) {
                let orderedItems: IOrderedItem[] = [];
                if (Array.isArray(order.items) && order.items.length > 0) {
                    orderedItems = order.items.map((item) => ({
                        userId,
                        orderId: resolvedOrderId,
                        restaurantId,
                        menuItemId: item.menuItemId,
                        menuItemPrice: item.menuItemPrice,
                        quantity: item.quantity,
                    }));
                } else {
                    const cartItems = await this.cartRepository.findCartItemsByRestaurant({
                        userId,
                        restaurantId,
                        session,
                    });
                    if (cartItems.length === 0) {
                        throw new NotFoundError('Must contain cart items to place order');
                    }
                    orderedItems = mapCartItemsToOrderedItems(
                        cartItems,
                        resolvedOrderId,
                        restaurantId,
                        userId,
                    );
                }

                await this.orderedItemRepository.createOrderedItem(orderedItems, session);
            }

            // Clear only the checked-out restaurant's cart items for this customer
            await this.cartRepository.deleteCartItemsByRestaurant(userId, restaurantId, session);

            return claimedOrder;
        });
    };

    private markPendingOrderTerminal = async (
        checkoutSession: Stripe.Checkout.Session,
        terminalStatus: OrderStatus.CANCELLED | OrderStatus.FAILED,
        paymentStatus: Extract<PaymentStatus, 'expired' | 'failed'>,
    ): Promise<IOrderDocument | null> => {
        const orderId = checkoutSession.metadata?.orderId || checkoutSession.client_reference_id;
        if (!orderId) return null;

        const order = await this.orderRepository.findOrderById(orderId);
        if (!order || order.paymentStatus === 'paid' || order.status !== OrderStatus.PENDING) {
            return order;
        }

        return await this.orderRepository.updateOrderPaymentDetails(orderId, {
            status: terminalStatus,
            paymentStatus,
            stripeSessionId: checkoutSession.id,
        });
    };

    private findBranchClosedMenuIds = async (
        restaurantId: string,
        cartItems: ICartDocument[],
    ): Promise<Set<string>> => {
        const globalMenuIds = cartItems
            .map((cartItem) => cartItem.itemId as IMenuDocument)
            .filter((menuItem) => menuItem?.isGlobal)
            .map((menuItem) => menuItem._id.toString());

        if (globalMenuIds.length === 0) {
            return new Set<string>();
        }

        const overrides = await this.branchMenuOverrideRepository.findByRestaurantAndMenuIds(
            restaurantId,
            globalMenuIds,
        );
        return new Set(
            overrides
                .filter((override) => override.isClosed)
                .map((override) => override.menuItemId.toString()),
        );
    };

    private findClosedMenuItems = (
        cartItems: ICartDocument[],
        branchClosedMenuIds: Set<string>,
    ): string[] => {
        return cartItems
            .filter((cartItem: ICartDocument) => {
                const menuItem = cartItem.itemId as IMenuDocument;
                if (!menuItem) return true;
                return (
                    menuItem.isClosed ||
                    (menuItem.isGlobal && branchClosedMenuIds.has(menuItem._id.toString()))
                );
            })
            .map((cartItem: ICartDocument) => (cartItem.itemId as IMenuDocument)?.name || 'Unknown Item');
    };
}
