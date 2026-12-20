import { KnowledgeCategory } from '../types';

export const RAG_EMBEDDING_MODEL = 'gemini-embedding-001';
export const RAG_DEFAULT_GEMINI_MODEL = 'gemini-2.0-flash';
export const RAG_CHUNK_SIZE = 600;
export const RAG_CHUNK_OVERLAP = 100;
export const RAG_MIN_SIMILARITY_SCORE = 0.25;

export const SUPPORTED_KB_FILE_EXTENSIONS = [
    '.pdf',
    '.txt',
    '.md',
    '.markdown',
    '.doc',
    '.docx',
    '.csv',
] as const;

export const CHATBOT_DEFAULT_SUGGESTIONS: string[] = [
    'What payment methods are accepted?',
    'What is the difference between Take-Home and Dine-In?',
    'Why is checkout unavailable for a branch or menu item?',
    'How do I track my order or download an invoice?',
    'How can I raise a support ticket?',
];

export const RAG_ACTIVE_DOCS_FILTER = {
    must: [{ key: 'metadata.isActive', match: { value: true } }],
};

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
