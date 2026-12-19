import { IOrderDocument, IRestaurantDocument, IUserDocument } from '../database/models';
import {
    BranchMenuOverrideRepository,
    MenuRepository,
    OrderedItemRepository,
    OrderRepository,
    RestaurantRepository,
    UserRepository,
} from '../database/repositories';
import { BadRequestError, NotFoundError } from '../errors';
import { IOrderSnapshotItem, OrderStatus, OrderType } from '../types';
import { executeTransaction } from '../utils';
import {
    assertBranchOrderAccess,
    extractDocId,
    mapSnapshotItemsToOrderedItems,
    resolveEffectiveUnitPrice,
} from './order-payment.helper';
import { dispatchOrderReceiptEmailJob, mapSnapshotItemsToReceiptItems } from './order-receipt.helper';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isEmailContact = (value: string): boolean => EMAIL_PATTERN.test(value.trim());

export const extractPhoneDigits = (value?: string | number | null): string => {
    if (value === undefined || value === null) return '';
    return String(value).replace(/\D/g, '');
};

const phonesMatch = (enteredDigits: string, storedDigits: string): boolean => {
    if (!storedDigits) return true;
    if (enteredDigits === storedDigits) return true;
    if (enteredDigits.length >= 10 && storedDigits.length >= 10) {
        return enteredDigits.slice(-10) === storedDigits.slice(-10);
    }
    return false;
};

export const assertAndNormalizeCashPayerContact = (
    customerContact: string,
    customer?: Pick<IUserDocument, 'email' | 'phone'> | null,
): string => {
    const trimmed = customerContact.trim();
    if (!trimmed) {
        throw new BadRequestError('Customer email ID or mobile number is required');
    }

    if (isEmailContact(trimmed)) {
        const normalized = trimmed.toLowerCase();
        if (customer?.email && customer.email.trim().toLowerCase() !== normalized) {
            throw new BadRequestError('Entered email ID does not match this order customer');
        }
        return normalized;
    }

    const enteredDigits = extractPhoneDigits(trimmed);
    if (enteredDigits.length < 7 || enteredDigits.length > 15) {
        throw new BadRequestError('Enter a valid customer email ID or 7-15 digit mobile number');
    }

    const storedDigits = extractPhoneDigits(customer?.phone);
    if (storedDigits && !phonesMatch(enteredDigits, storedDigits)) {
        throw new BadRequestError('Entered mobile number does not match this order customer');
    }

    return trimmed;
};

export const findPendingCashOrdersForBranch = async (params: {
    restaurantId: string;
    contact: string;
    actorId: string;
    restaurantRepository: RestaurantRepository;
    userRepository?: UserRepository;
    orderRepository: OrderRepository;
}) => {
    const restaurant: IRestaurantDocument | null = await params.restaurantRepository.findRestaurantById(
        params.restaurantId,
    );
    if (!restaurant) throw new NotFoundError('Restaurant not found');

    await assertBranchOrderAccess(
        params.restaurantRepository,
        restaurant,
        params.actorId,
        'You cannot view pending cash orders for another branch',
    );

    const customers = await (params.userRepository?.findCustomersByContact(params.contact) ??
        Promise.resolve([]));
    if (customers.length === 0) return [];

    const userIds = customers.map((c) => c._id.toString());
    const orders = await params.orderRepository.findPendingCashOrdersForUsers(params.restaurantId, userIds);

    return orders.map((order) => {
        const customerDoc = order.userId as unknown as Partial<IUserDocument> | undefined;
        return {
            _id: order._id.toString(),
            orderType: order.orderType ?? 'take_home',
            totalAmount: order.totalAmount,
            status: order.status,
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
            createdAt: order.createdAt,
            items: order.items ?? [],
            customer: {
                name: customerDoc?.name || 'Customer',
                email: customerDoc?.email || '',
                phone: customerDoc?.phone ? String(customerDoc.phone) : '',
            },
        };
    });
};

export const collectCashPaymentForOrder = async (params: {
    orderId: string;
    customerContact: string;
    actorId: string;
    orderRepository: OrderRepository;
    restaurantRepository: RestaurantRepository;
    userRepository?: UserRepository;
}): Promise<IOrderDocument> => {
    const order = await params.orderRepository.findOrderById(params.orderId);
    if (!order) throw new NotFoundError('Order not found');

    const restaurantId = extractDocId(order.restaurantId);
    const restaurant = await params.restaurantRepository.findRestaurantById(restaurantId);
    if (!restaurant) throw new NotFoundError('Restaurant not found');

    await assertBranchOrderAccess(
        params.restaurantRepository,
        restaurant,
        params.actorId,
        'You cannot collect cash payment for another branch order',
    );

    if (order.paymentMethod !== 'cod') {
        throw new BadRequestError('Only cash payment orders can be marked as cash collected');
    }

    if (order.paymentStatus === 'paid') {
        throw new BadRequestError('Cash payment has already been collected for this order');
    }

    if (
        order.status === OrderStatus.PENDING ||
        order.status === OrderStatus.FAILED ||
        order.status === OrderStatus.CANCELLED
    ) {
        throw new BadRequestError('Cannot collect cash for an inactive or cancelled order');
    }

    const customerId = extractDocId(order.userId);
    const customer = params.userRepository ? await params.userRepository.findUserById(customerId) : null;
    const resolvedContact = assertAndNormalizeCashPayerContact(params.customerContact, customer);

    const updatedOrder = await params.orderRepository.claimCashOrderPayment(order._id.toString(), {
        paymentStatus: 'paid',
        paidAt: new Date(),
        cashCollectedBy: params.actorId,
        cashPayerContact: resolvedContact,
    });

    if (!updatedOrder) {
        throw new BadRequestError('Cash payment has already been recorded for this order');
    }

    const receiptEmail = isEmailContact(resolvedContact) ? resolvedContact : customer?.email?.trim();
    if (receiptEmail) {
        await dispatchOrderReceiptEmailJob({
            orderId: updatedOrder._id.toString(),
            userId: customerId || undefined,
            recipientEmail: receiptEmail,
            customerName: customer?.name || order.customerDetails?.name || 'Customer',
            restaurantId,
            restaurantName: restaurant.name,
            orderType: updatedOrder.orderType ?? 'take_home',
            paymentMethod: 'cod',
            paymentStatus: 'paid',
            totalAmount: updatedOrder.totalAmount ?? order.totalAmount ?? 0,
            placedAt: updatedOrder.paidAt || updatedOrder.createdAt,
            items: mapSnapshotItemsToReceiptItems(updatedOrder.items ?? order.items ?? []),
            userRepository: params.userRepository,
            restaurantRepository: params.restaurantRepository,
            jobIdOverride: `order-receipt-${updatedOrder._id.toString()}-paid`,
        });
    }

    return updatedOrder;
};

export interface ICreateCashOrderPayload {
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    orderType?: OrderType;
    items: { menuItemId: string; quantity: number }[];
}

export interface ICreateBranchCashOrderInput extends ICreateCashOrderPayload {
    restaurantId: string;
    actorId: string;
    restaurantRepository: RestaurantRepository;
    menuRepository?: MenuRepository;
    branchMenuOverrideRepository: BranchMenuOverrideRepository;
    orderRepository: OrderRepository;
    orderedItemRepository: OrderedItemRepository;
    userRepository?: UserRepository;
}

const resolveCounterCustomerUserId = async (
    userRepository: UserRepository | undefined,
    email?: string,
    phone?: string,
): Promise<string | undefined> => {
    if (!userRepository) return undefined;
    if (email) {
        const byEmail = await userRepository.findUserByEmail(email.toLowerCase());
        if (byEmail?._id) return byEmail._id.toString();
    }
    if (phone) {
        const matches = await userRepository.findCustomersByContact(phone);
        if (matches?.[0]?._id) return matches[0]._id.toString();
    }
    return undefined;
};

const loadValidatedCounterOrderItems = async (params: {
    restaurantId: string;
    items: { menuItemId: string; quantity: number }[];
    menuRepository: MenuRepository;
    branchMenuOverrideRepository: BranchMenuOverrideRepository;
}): Promise<IOrderSnapshotItem[]> => {
    const mergedQuantities = new Map<string, number>();
    params.items.forEach((item) => {
        mergedQuantities.set(item.menuItemId, (mergedQuantities.get(item.menuItemId) ?? 0) + item.quantity);
    });

    const menuDocs = await Promise.all(
        Array.from(mergedQuantities.keys()).map((id) => params.menuRepository.findMenuItemById(id)),
    );

    const globalIds = menuDocs
        .filter((doc): doc is NonNullable<typeof doc> => Boolean(doc && doc.isGlobal))
        .map((doc) => doc._id.toString());
    const closedGlobalSet =
        globalIds.length > 0
            ? new Set(
                  (
                      await params.branchMenuOverrideRepository.findByRestaurantAndMenuIds(
                          params.restaurantId,
                          globalIds,
                      )
                  )
                      .filter((override) => override.isClosed)
                      .map((override) => override.menuItemId.toString()),
              )
            : new Set<string>();

    return Array.from(mergedQuantities.entries()).map(([menuItemId, quantity]) => {
        const menuItem = menuDocs.find((doc) => doc?._id.toString() === menuItemId);
        if (!menuItem) throw new NotFoundError('Selected menu item was not found');

        const belongsToBranch =
            menuItem.isGlobal || extractDocId(menuItem.restaurantId) === params.restaurantId;
        if (!belongsToBranch) {
            throw new BadRequestError(`"${menuItem.name}" does not belong to this branch`);
        }

        if (menuItem.isClosed || (menuItem.isGlobal && closedGlobalSet.has(menuItemId))) {
            throw new BadRequestError(`"${menuItem.name}" is currently unavailable`);
        }

        return {
            menuItemId,
            name: menuItem.name,
            menuItemPrice: resolveEffectiveUnitPrice(menuItem),
            quantity,
            imageUrl: menuItem.imageUrl,
        };
    });
};

export const createCashOrderForBranch = async (params: ICreateBranchCashOrderInput) => {
    if (!params.menuRepository) {
        throw new BadRequestError('Menu repository is not configured');
    }

    const restaurant = await params.restaurantRepository.findRestaurantById(params.restaurantId);
    if (!restaurant) throw new NotFoundError('Restaurant not found');

    await assertBranchOrderAccess(
        params.restaurantRepository,
        restaurant,
        params.actorId,
        'You cannot create cash orders for another branch',
    );

    const normalizedName = params.customerName.trim();
    const normalizedEmail = params.customerEmail?.trim().toLowerCase() || undefined;
    const normalizedPhone = params.customerPhone?.trim() || undefined;
    const primaryContact = normalizedPhone || normalizedEmail;
    if (!normalizedName || !primaryContact) {
        throw new BadRequestError('Customer name and either email ID or mobile number are required');
    }

    const snapshotItems = await loadValidatedCounterOrderItems({
        restaurantId: params.restaurantId,
        items: params.items,
        menuRepository: params.menuRepository,
        branchMenuOverrideRepository: params.branchMenuOverrideRepository,
    });

    const totalPaise = snapshotItems.reduce(
        (sum, item) => sum + Math.round(item.menuItemPrice * 100) * item.quantity,
        0,
    );
    const totalAmount = Number((totalPaise / 100).toFixed(2));
    const orderType: OrderType = params.orderType ?? 'take_home';
    const matchedUserId = await resolveCounterCustomerUserId(
        params.userRepository,
        normalizedEmail,
        normalizedPhone,
    );
    const paidAt = new Date();
    const customerDetails = {
        name: normalizedName,
        ...(normalizedEmail ? { email: normalizedEmail } : {}),
        ...(normalizedPhone ? { phone: normalizedPhone } : {}),
    };

    const createdOrder = await executeTransaction(async (session) => {
        const order = await params.orderRepository.createOrder(
            {
                ...(matchedUserId ? { userId: matchedUserId } : {}),
                restaurantId: params.restaurantId,
                orderType,
                totalAmount,
                status: OrderStatus.CONFIRMED,
                paymentMethod: 'cod',
                paymentStatus: 'paid',
                paidAt,
                cashCollectedBy: params.actorId,
                cashPayerContact: primaryContact,
                customerDetails,
                items: snapshotItems,
            },
            session,
        );

        const orderedItems = mapSnapshotItemsToOrderedItems(
            snapshotItems,
            order._id.toString(),
            params.restaurantId,
            matchedUserId,
        );
        await params.orderedItemRepository.createOrderedItem(orderedItems, session);
        return order;
    });

    if (normalizedEmail) {
        await dispatchOrderReceiptEmailJob({
            orderId: createdOrder._id.toString(),
            userId: matchedUserId,
            recipientEmail: normalizedEmail,
            customerName: normalizedName,
            restaurantId: params.restaurantId,
            restaurantName: restaurant.name,
            orderType,
            paymentMethod: 'cod',
            paymentStatus: 'paid',
            totalAmount,
            placedAt: paidAt,
            items: mapSnapshotItemsToReceiptItems(snapshotItems),
            userRepository: params.userRepository,
            restaurantRepository: params.restaurantRepository,
        });
    }

    return {
        _id: createdOrder._id.toString(),
        userDetails: customerDetails,
        status: createdOrder.status,
        orderType,
        paymentMethod: 'cod' as const,
        paymentStatus: 'paid' as const,
        paidAt,
        cashPayerContact: primaryContact,
        totalAmount,
        orderedItems: snapshotItems.map((item) => ({
            name: item.name,
            imageUrl: item.imageUrl || '',
            quantity: item.quantity,
            price: item.menuItemPrice,
        })),
        createdAt: createdOrder.createdAt ?? paidAt,
    };
};
