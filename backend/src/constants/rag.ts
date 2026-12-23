import { KnowledgeCategory } from '../types';

export const RAG_EMBEDDING_MODEL = 'gemini-embedding-001';
export const RAG_DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export const GEMINI_MODEL_OPTIONS = [
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Fast & Recommended)' },
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (High Reasoning)' },
    { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (Lightweight)' },
    { value: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview' },
    { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
    { value: 'gemini-flash-latest', label: 'Gemini Flash Latest' },
    { value: 'gemini-pro-latest', label: 'Gemini Pro Latest' },
] as const;

export const ALLOWED_GEMINI_MODELS = GEMINI_MODEL_OPTIONS.map((item) => item.value) as [
    (typeof GEMINI_MODEL_OPTIONS)[number]['value'],
    ...(typeof GEMINI_MODEL_OPTIONS)[number]['value'][],
];
export const RAG_CHUNK_SIZE = 1800;
export const RAG_CHUNK_OVERLAP = 200;
export const RAG_EMBED_BATCH_SIZE = 50;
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
        title: 'Accepted Payment Methods (Stripe & Counter Cash)',
        category: 'payments',
        tags: ['payment', 'stripe', 'card', 'cash', 'checkout'],
        content: [
            'Customers placing orders online pay exclusively via Stripe (credit or debit card) for either Take-Home or Dine-In orders.',
            'Minimum order total for online Stripe payment is ₹0.50 (50 paise).',
            'If a Stripe checkout session is still open and your cart has not changed, retrying checkout reuses your existing pending payment session so you are not charged twice.',
            'Cash orders are handled exclusively by the Branch Admin at the restaurant counter after entering the customer details, after which a paid receipt email is sent.',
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
