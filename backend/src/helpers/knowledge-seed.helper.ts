import { KnowledgeCategory } from '../types';

export interface StarterKnowledgeSeedItem {
    sourceKey: string;
    title: string;
    category: KnowledgeCategory;
    tags: string[];
    content: string;
}

export const STARTER_KNOWLEDGE_DOCUMENTS: StarterKnowledgeSeedItem[] = [
    {
        sourceKey: 'starter:payments-checkout',
        title: 'Accepted Payment Methods (Stripe & Cash / COD)',
        category: 'payments',
        tags: ['payment', 'stripe', 'card', 'cash', 'cod', 'checkout'],
        content: [
            'Customers can pay either online via Stripe (credit or debit card) or by Cash on Counter / Cash on Delivery (COD), depending on branch feature settings.',
            'Minimum order total for online Stripe payment is ₹0.50 (50 paise).',
            'If a Stripe checkout session is still open and your cart has not changed, retrying checkout reuses your existing pending payment session so you are not charged twice.',
            'For cash orders placed from your cart, branch staff collect cash payment at the counter and update payment status to paid, after which a paid receipt email is sent.',
        ].join('\n\n'),
    },
    {
        sourceKey: 'starter:order-types-tracking',
        title: 'Order Types (Take-Home vs Dine-In) & Status Tracking',
        category: 'orders',
        tags: ['order', 'take-home', 'dine-in', 'status', 'tracking', 'receipt'],
        content: [
            'During checkout review, customers can choose between Take-Home (pickup/delivery) and Dine-In order types.',
            'Once confirmed, orders progress through Confirmed, Preparing, and Delivered statuses.',
            'You can track all your orders, status updates, and download PDF invoices anytime from the My Orders page.',
        ].join('\n\n'),
    },
    {
        sourceKey: 'starter:branch-timings-holidays',
        title: 'Restaurant Branch Timings & Holidays',
        category: 'branches',
        tags: ['timing', 'hours', 'open', 'closed', 'holiday', 'branch'],
        content: [
            'Each restaurant branch follows a weekly opening and closing schedule.',
            'Branches can also mark specific calendar dates as branch holidays. Ordering and checkout are paused for a branch during closed hours or declared holidays.',
            'Menu items marked as unavailable or closed by a branch cannot be checked out until the branch re-opens them.',
        ].join('\n\n'),
    },
    {
        sourceKey: 'starter:support-tickets',
        title: 'Customer Support Tickets & Contact Us',
        category: 'faq',
        tags: ['support', 'ticket', 'contact', 'help', 'complaint'],
        content: [
            'Logged-in customers can raise a support ticket from the Raise a Ticket page and monitor ticket status updates directly in their account.',
            'Visitors who are not logged in can send inquiries using the Contact Us form.',
            'For urgent order-specific issues, include your Order Reference ID when raising a ticket.',
        ].join('\n\n'),
    },
    {
        sourceKey: 'starter:account-sessions',
        title: 'Account Verification, Security & Active Devices',
        category: 'policies',
        tags: ['account', 'otp', 'login', 'session', 'device', 'password'],
        content: [
            'New customer accounts require email OTP verification before placing orders.',
            'For security, accounts allow up to 2 active device sessions at a time. You can view and revoke active sessions from your profile menu under Active Sessions.',
            'Customers can also sign in with Google or reset forgotten passwords via email reset links.',
        ].join('\n\n'),
    },
];

export const buildCatalogBranchSyncDocument = (
    branches: Array<{
        _id: unknown;
        name?: string;
        city?: string;
        country?: string;
        deliveryTime?: number;
        cuisines?: string[] | string;
    }>,
): { title: string; content: string; tags: string[] } => {
    const lines = branches.map((branch) => {
        const cuisineText = Array.isArray(branch.cuisines)
            ? branch.cuisines.join(', ')
            : typeof branch.cuisines === 'string'
              ? branch.cuisines.trim()
              : '';
        const cuisines = cuisineText ? `Cuisines: ${cuisineText}.` : '';
        const delivery = branch.deliveryTime
            ? `Estimated prep/delivery time: ${branch.deliveryTime} mins.`
            : '';
        const location = [branch.city, branch.country].filter(Boolean).join(', ');
        return `Branch "${branch.name || 'Restaurant Branch'}"${location ? ` located in ${location}` : ''}. ${cuisines} ${delivery}`.trim();
    });

    return {
        title: 'Active Restaurant Branches & Locations Directory',
        tags: ['branches', 'locations', 'cuisines', 'delivery', 'directory'],
        content:
            lines.length > 0 ? lines.join('\n\n') : 'No active restaurant branches are currently listed.',
    };
};

export const buildCatalogMenuSyncDocument = (
    items: Array<{
        name?: string;
        description?: string;
        price?: number;
        salePrice?: number;
        category?: string;
        isVeg?: boolean;
        isGlobal?: boolean;
    }>,
): { title: string; content: string; tags: string[] } => {
    const lines = items.slice(0, 120).map((item) => {
        const effectivePrice =
            item.salePrice !== undefined && item.salePrice !== null ? item.salePrice : item.price;
        const priceNote =
            item.salePrice !== undefined && item.salePrice !== null && item.price
                ? `₹${item.salePrice} (on sale from ₹${item.price})`
                : effectivePrice !== undefined
                  ? `₹${effectivePrice}`
                  : 'Price varies';
        const dietary = item.isVeg === true ? 'Vegetarian' : item.isVeg === false ? 'Non-Vegetarian' : '';
        const cat = item.category ? `Category: ${item.category}.` : '';
        const desc = item.description ? item.description.trim() : '';
        return `${item.name || 'Menu Item'} (${[dietary, item.isGlobal ? 'Global Signature' : ''].filter(Boolean).join(', ') || 'Menu'}): ${priceNote}. ${cat} ${desc}`.trim();
    });

    return {
        title: 'Available Menu Dishes, Prices & Dietary Options',
        tags: ['menu', 'dishes', 'price', 'vegetarian', 'food', 'catalog'],
        content: lines.length > 0 ? lines.join('\n\n') : 'No active menu items are currently available.',
    };
};
