const ORDER_URL = '/order';

const orderApiUrls = {
    getMyOrdersUrl: (page: number, limit?: number) =>
        `${ORDER_URL}?page=${page ?? 1}${limit ? `&limit=${limit}` : ''}`,
    getRestaurantOrdersUrl: (restaurantId: string, page: number, limit?: number) =>
        `${ORDER_URL}/restaurant/${restaurantId}?page=${page ?? 1}${limit ? `&limit=${limit}` : ''}`,
    checkoutOrderUrl: `${ORDER_URL}/payment/checkout`,
    verifyPaymentSessionUrl: (sessionId: string) =>
        `${ORDER_URL}/payment/verify/${encodeURIComponent(sessionId)}`,
    updateOrderStatusUrl: (orderId: string) => `${ORDER_URL}/restaurant/status/${orderId}`,
    getPendingCashOrdersUrl: (restaurantId: string, contact: string) =>
        `${ORDER_URL}/restaurant/${restaurantId}/pending-cash?contact=${encodeURIComponent(contact)}`,
    collectCashPaymentUrl: (orderId: string) => `${ORDER_URL}/restaurant/${orderId}/collect-cash`,
    createCashOrderUrl: (restaurantId: string) => `${ORDER_URL}/restaurant/${restaurantId}/cash-order`,
};

export default orderApiUrls;
