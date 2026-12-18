import Stripe from 'stripe';
import { autoInjectable } from 'tsyringe';
import { GetRestaurantOrders, IOrder, Orders, OrderStatus, OrderType, PaymentMethodType } from '../types';
import {
    AddressRepository,
    BranchMenuOverrideRepository,
    CartRepository,
    MenuRepository,
    OrderRepository,
    OrderedItemRepository,
    PlatformTimingRepository,
    RestaurantRepository,
    UserRepository,
    WebhookEventRepository,
} from '../database/repositories';
import { assertBranchOpenForOrdering, DEFAULT_WEEKLY_TIMING } from '../helpers/branch-timing.helper';
import { FeatureSettingsService } from './feature-settings.service';
import { assertCheckoutAndPaymentAllowed } from '../helpers/feature-settings.helper';
import {
    IAddressDocument,
    ICartDocument,
    IOrderDocument,
    IRestaurantDocument,
    IUserDocument,
} from '../database/models';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors';
import { appConfig } from '../config/app-config';
import { executeTransaction, getPaginationSkipValue, getPaginationTotalNumberOfPages } from '../utils';
import {
    assertBranchOrderAccess,
    assertNoClosedMenuItems,
    assertPaidSessionAmountMatches,
    buildOrderSnapshotItems,
    buildPaidOrderUpdatePayload,
    buildStripeLineItems,
    buildVerifySessionResult,
    calculateOrderTotalAmount,
    constructStripeWebhookEvent,
    createStripeCheckoutSession,
    expireStripeSessionSafely,
    extractDocId,
    findBranchClosedMenuIds,
    handleStripeWebhookEventIdempotently,
    mapCartItemsToOrderedItems,
    markPendingOrderTerminalInDb,
    MINIMUM_STRIPE_INR_PAISE,
    persistFulfilledOrderItems,
    resolveFrontendBaseUrl,
    retrieveStripeSessionStrict,
    reuseOrExpirePendingStripeOrder,
} from '../helpers/order-payment.helper';
import { withCheckoutLock } from '../helpers/checkout-lock.helper';
import { dispatchCodOrderReceipt, dispatchStripeOrderReceipt } from '../helpers/order-receipt.helper';
import {
    collectCashPaymentForOrder,
    createCashOrderForBranch,
    findPendingCashOrdersForBranch,
    ICreateCashOrderPayload,
} from '../helpers/cash-payment.helper';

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
        private readonly platformTimingRepository?: PlatformTimingRepository,
        private readonly featureSettingsService?: FeatureSettingsService,
        private readonly userRepository?: UserRepository,
        private readonly menuRepository?: MenuRepository,
        private readonly webhookEventRepository?: WebhookEventRepository,
    ) {}

    public createOrder = async (
        userId: string,
        orderData: Pick<IOrder, 'restaurantId'> & {
            frontendOrigin?: string;
            paymentMethod?: PaymentMethodType;
            orderType?: OrderType;
        },
    ): Promise<{
        stripePaymentUrl?: string;
        orderId: string;
        paymentMethod: PaymentMethodType;
        orderType: OrderType;
    }> => {
        const { restaurantId, frontendOrigin } = orderData;
        const paymentMethod: PaymentMethodType = orderData.paymentMethod ?? 'stripe';
        const orderType: OrderType = orderData.orderType ?? 'take_home';

        const restaurant: IRestaurantDocument | null =
            await this.restaurantRepository.findRestaurantById(restaurantId);
        if (!restaurant) throw new BadRequestError('Restaurant does not exist');

        if (this.featureSettingsService) {
            const branchFeatureConfig =
                await this.featureSettingsService.getEffectiveBranchFeaturesForCustomer(restaurantId);
            assertCheckoutAndPaymentAllowed(branchFeatureConfig.effectiveFeatures, paymentMethod);
        }

        const defaultTimingDoc = await (this.platformTimingRepository?.getDefaultTiming() ??
            Promise.resolve(null));
        assertBranchOpenForOrdering(restaurant, defaultTimingDoc?.weeklyTiming ?? DEFAULT_WEEKLY_TIMING);

        return await withCheckoutLock(`${userId}:${restaurantId}`, async () => {
            const [cartItems, address]: [ICartDocument[], IAddressDocument | null] = await Promise.all([
                this.cartRepository.findCartItemsByRestaurant({ userId, restaurantId }),
                this.addressRepository.findAddressByUserId(userId),
            ]);

            if (cartItems.length === 0) throw new BadRequestError('Must contain cart items to place order');

            const branchClosedMenuIds = await findBranchClosedMenuIds(
                this.branchMenuOverrideRepository,
                restaurantId,
                cartItems,
            );
            assertNoClosedMenuItems(cartItems, branchClosedMenuIds);

            const addressId = address?._id.toString();
            const snapshotItems = buildOrderSnapshotItems(cartItems);
            const totalAmount = calculateOrderTotalAmount(cartItems);

            if (paymentMethod === 'cod') {
                const codOrder = await executeTransaction(async (session) => {
                    const created = await this.orderRepository.createOrder(
                        {
                            userId,
                            restaurantId,
                            ...(addressId ? { addressId } : {}),
                            orderType,
                            totalAmount,
                            status: OrderStatus.CONFIRMED,
                            paymentMethod: 'cod',
                            paymentStatus: 'pending',
                            items: snapshotItems,
                        },
                        session,
                    );
                    const orderedItems = mapCartItemsToOrderedItems(
                        cartItems,
                        created._id.toString(),
                        restaurantId,
                        userId,
                    );
                    await this.orderedItemRepository.createOrderedItem(orderedItems, session);
                    await this.cartRepository.deleteCartItemsByRestaurant(userId, restaurantId, session);
                    return created;
                });
                await dispatchCodOrderReceipt(
                    codOrder,
                    restaurant,
                    address,
                    snapshotItems,
                    this.userRepository,
                );
                return { orderId: codOrder._id.toString(), paymentMethod: 'cod', orderType };
            }

            if (Math.round(totalAmount * 100) < MINIMUM_STRIPE_INR_PAISE) {
                throw new BadRequestError('Order total must be at least ₹0.50 for online payment');
            }

            const reusablePending = await reuseOrExpirePendingStripeOrder({
                orderRepository: this.orderRepository,
                userId,
                restaurantId,
                totalAmount,
                orderType,
                snapshotItems,
                fulfillPaidOrder: this.fulfillPaidOrder,
            });
            if (reusablePending) return reusablePending;

            const order: IOrderDocument = await this.orderRepository.createOrder({
                userId,
                restaurantId,
                ...(addressId ? { addressId } : {}),
                orderType,
                totalAmount,
                status: OrderStatus.PENDING,
                paymentMethod: 'stripe',
                paymentStatus: 'pending',
                items: snapshotItems,
            });

            const orderId = order._id.toString();
            const baseUrl = resolveFrontendBaseUrl(frontendOrigin);
            let checkoutSession: Stripe.Checkout.Session | undefined;
            try {
                checkoutSession = await createStripeCheckoutSession({
                    lineItems: buildStripeLineItems(cartItems),
                    orderId,
                    userId,
                    restaurantId,
                    successUrl: `${baseUrl}/order/success?session_id={CHECKOUT_SESSION_ID}`,
                    cancelUrl: `${baseUrl}/cart/${restaurantId}`,
                });
                if (!checkoutSession.url) throw new Error('Error while creating checkout session');
                await this.orderRepository.updateOrderPaymentDetails(orderId, {
                    stripeSessionId: checkoutSession.id,
                });
            } catch (error) {
                if (checkoutSession?.id) {
                    await expireStripeSessionSafely(checkoutSession.id);
                }
                await this.orderRepository.deleteOrderById(orderId).catch(() => undefined);
                throw error;
            }
            return { stripePaymentUrl: checkoutSession.url, orderId, paymentMethod: 'stripe', orderType };
        });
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

        await assertBranchOrderAccess(
            this.restaurantRepository,
            restaurant,
            ownerId,
            'You cannot access other restaurant orders',
        );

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
        const event = constructStripeWebhookEvent(
            requestBody,
            stripeSignature,
            appConfig.STRIPE_WEBHOOK_ENDPOINT_SECRET,
        );

        return await handleStripeWebhookEventIdempotently({
            event,
            webhookEventRepository: this.webhookEventRepository,
            orderRepository: this.orderRepository,
            processEvent: async () => {
                if (
                    event.type === 'checkout.session.completed' ||
                    event.type === 'checkout.session.async_payment_succeeded'
                ) {
                    return await this.fulfillPaidOrder(event.data.object as Stripe.Checkout.Session, status);
                }
                if (event.type === 'checkout.session.expired') {
                    return await markPendingOrderTerminalInDb(
                        this.orderRepository,
                        event.data.object as Stripe.Checkout.Session,
                        OrderStatus.CANCELLED,
                        'expired',
                    );
                }
                if (event.type === 'checkout.session.async_payment_failed') {
                    return await markPendingOrderTerminalInDb(
                        this.orderRepository,
                        event.data.object as Stripe.Checkout.Session,
                        OrderStatus.FAILED,
                        'failed',
                    );
                }
                return null;
            },
        });
    };

    public verifyCheckoutSession = async (
        userId: string,
        sessionId: string,
    ): Promise<IVerifyCheckoutSessionResult> => {
        if (!sessionId || !sessionId.startsWith('cs_')) {
            throw new BadRequestError('Invalid Stripe checkout session id');
        }

        const checkoutSession = await retrieveStripeSessionStrict(sessionId);
        if (!checkoutSession) {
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
            return buildVerifySessionResult(
                true,
                'paid',
                confirmed?._id.toString() || order._id.toString(),
                confirmed?.status || OrderStatus.CONFIRMED,
                order.totalAmount,
            );
        }
        if (checkoutSession.status === 'expired' && order.status === OrderStatus.PENDING) {
            const cancelled = await markPendingOrderTerminalInDb(
                this.orderRepository,
                checkoutSession,
                OrderStatus.CANCELLED,
                'expired',
            );
            return buildVerifySessionResult(
                false,
                'expired',
                order._id.toString(),
                cancelled?.status || OrderStatus.CANCELLED,
                order.totalAmount,
            );
        }
        return buildVerifySessionResult(
            false,
            checkoutSession.payment_status || order.paymentStatus || 'pending',
            order._id.toString(),
            order.status,
            order.totalAmount,
        );
    };

    public updateOrderStatus = async (
        orderId: string,
        status: OrderStatus,
        ownerId: string,
    ): Promise<IOrderDocument | null> => {
        const order: IOrderDocument | null = await this.orderRepository.findOrderById(orderId);
        if (!order) throw new NotFoundError('Order not found');

        await assertBranchOrderAccess(
            this.restaurantRepository,
            order.restaurantId as IRestaurantDocument,
            ownerId,
            'You cannot update other restaurants order status',
        );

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
        const { fulfilledOrder, newlyClaimedContext } = await executeTransaction(async (session) => {
            const orderId = checkoutSession.metadata?.orderId || checkoutSession.client_reference_id;
            if (!orderId) {
                throw new BadRequestError('Order ID is missing in checkout session');
            }

            const order: IOrderDocument | null =
                (await this.orderRepository.findOrderById(orderId, session)) ||
                (await this.orderRepository.findOrderByStripeSessionId(checkoutSession.id, session));
            if (!order) throw new NotFoundError('Order not found');

            if (checkoutSession.payment_status !== 'paid') {
                return { fulfilledOrder: order, newlyClaimedContext: null };
            }

            // Idempotent return if webhook or redirect verify already confirmed this order
            if (
                order.paymentStatus === 'paid' ||
                (order.status !== OrderStatus.PENDING &&
                    order.status !== OrderStatus.FAILED &&
                    order.status !== OrderStatus.CANCELLED)
            ) {
                return { fulfilledOrder: order, newlyClaimedContext: null };
            }

            assertPaidSessionAmountMatches(checkoutSession, order.totalAmount);

            const resolvedOrderId = order._id.toString();
            const userId = extractDocId(order.userId as IUserDocument);
            const restaurantId = extractDocId(order.restaurantId as IRestaurantDocument);
            const paymentUpdateData = buildPaidOrderUpdatePayload(checkoutSession, targetStatus);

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
                const existingOrder =
                    (await this.orderRepository.findOrderById(resolvedOrderId, session)) || order;
                return { fulfilledOrder: existingOrder, newlyClaimedContext: null };
            }

            const receiptItems = await persistFulfilledOrderItems({
                order,
                resolvedOrderId,
                restaurantId,
                userId,
                orderedItemRepository: this.orderedItemRepository,
                cartRepository: this.cartRepository,
                session,
            });

            // Clear only the checked-out restaurant's cart items for this customer
            await this.cartRepository.deleteCartItemsByRestaurant(userId, restaurantId, session);

            return {
                fulfilledOrder: claimedOrder,
                newlyClaimedContext: { order, claimedOrder, userId, restaurantId, receiptItems },
            };
        });

        if (newlyClaimedContext) {
            await dispatchStripeOrderReceipt(newlyClaimedContext, {
                userRepository: this.userRepository,
                addressRepository: this.addressRepository,
                restaurantRepository: this.restaurantRepository,
            });
        }

        return fulfilledOrder;
    };

    private cashOrderRepos = () => ({
        orderRepository: this.orderRepository,
        orderedItemRepository: this.orderedItemRepository,
        restaurantRepository: this.restaurantRepository,
        branchMenuOverrideRepository: this.branchMenuOverrideRepository,
        userRepository: this.userRepository,
        menuRepository: this.menuRepository,
    });

    public getPendingCashOrders = async (restaurantId: string, contact: string, actorId: string) =>
        findPendingCashOrdersForBranch({ restaurantId, contact, actorId, ...this.cashOrderRepos() });

    public collectCashPayment = async (orderId: string, customerContact: string, actorId: string) =>
        collectCashPaymentForOrder({ orderId, customerContact, actorId, ...this.cashOrderRepos() });

    public createCashOrder = async (
        restaurantId: string,
        actorId: string,
        payload: ICreateCashOrderPayload,
    ) => createCashOrderForBranch({ restaurantId, actorId, ...payload, ...this.cashOrderRepos() });
}
