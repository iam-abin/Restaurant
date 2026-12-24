/**
 * Input validation length, count, and numeric range limits shared across
 * Zod request schemas (`src/validations/*`) and Mongoose schemas (`src/database/models/*`).
 */

// Generic / Shared field limits
export const MIN_SEARCH_LENGTH = 1;
export const MAX_SEARCH_LENGTH = 100;
export const MAX_URL_LENGTH = 2048;
export const MAX_S3_KEY_LENGTH = 512;
export const MAX_FILE_NAME_LENGTH = 200;
export const MIN_CONTENT_TYPE_LENGTH = 3;
export const MAX_CONTENT_TYPE_LENGTH = 120;

export const MIN_NAME_LENGTH = 1;
export const MAX_NAME_LENGTH = 50;
export const MIN_CITY_LENGTH = 2;
export const MAX_CITY_LENGTH = 60;
export const MIN_COUNTRY_LENGTH = 2;
export const MAX_COUNTRY_LENGTH = 60;
export const MIN_ADDRESS_LENGTH = 1;
export const MAX_ADDRESS_LENGTH = 50;
export const MAX_PROFILE_ADDRESS_LENGTH = 150;
export const MIN_BRANCH_ADDRESS_LENGTH = 2;
export const MAX_BRANCH_ADDRESS_LENGTH = 150;

// Auth, OTP, Session & RBAC limits
export const OTP_LENGTH = 6;
export const RESET_TOKEN_LENGTH = 80;
export const RESET_TOKEN_HASH_LENGTH = 64;
export const MIN_PASSWORD_LENGTH = 4;
export const MAX_PASSWORD_LENGTH = 50;
export const MAX_SIGNIN_PASSWORD_LENGTH = 100;
export const MAX_GOOGLE_CREDENTIAL_LENGTH = 4096;
export const MIN_SESSION_ID_LENGTH = 8;
export const MAX_SESSION_ID_LENGTH = 128;
export const MIN_ROLE_NAME_LENGTH = 1;
export const MAX_ROLE_NAME_LENGTH = 60;

// Cart limits
export const CART_MIN_QUANTITY = 1;
export const CART_MAX_QUANTITY = 10;

// Menu & Category limits
export const MIN_MENU_NAME_LENGTH = 2;
export const MAX_MENU_NAME_LENGTH = 50;
export const MIN_MENU_DESCRIPTION_LENGTH = 10;
export const MAX_MENU_DESCRIPTION_LENGTH = 200;
export const MIN_CUISINE_LENGTH = 2;
export const MAX_CUISINE_LENGTH = 50;
export const MAX_CUISINE_FILTER_LENGTH = 60;
export const MIN_MENU_PRICE = 0;
export const MAX_MENU_PRICE = 100000;

// Rating limits
export const MIN_RATING_INPUT = 0;
export const MIN_RATING_VALUE = 1;
export const MAX_RATING_VALUE = 5;

// Restaurant / Branch limits
export const MIN_DELIVERY_TIME_MINUTES = 1;
export const MAX_DELIVERY_TIME_MINUTES = 300;
export const MIN_HOLIDAY_REASON_LENGTH = 2;
export const MAX_HOLIDAY_REASON_LENGTH = 200;
export const MAX_SELECTED_CUISINES_LENGTH = 500;

// Order & Checkout limits
export const MIN_STRIPE_SESSION_ID_LENGTH = 10;
export const MAX_STRIPE_SESSION_ID_LENGTH = 255;
export const MIN_ORDER_CONTACT_LENGTH = 3;
export const MIN_STRICT_ORDER_CONTACT_LENGTH = 5;
export const MAX_ORDER_CONTACT_LENGTH = 120;
export const MIN_ORDER_CUSTOMER_NAME_LENGTH = 2;
export const MAX_ORDER_CUSTOMER_NAME_LENGTH = 80;
export const MAX_ORDER_PHONE_LENGTH = 25;
export const MIN_ORDER_ITEM_QUANTITY = 1;
export const MAX_ORDER_ITEM_QUANTITY = 50;
export const MIN_ORDER_ITEMS_COUNT = 1;
export const MAX_ORDER_ITEMS_COUNT = 40;

// Knowledge Base & Chatbot limits
export const KB_TITLE_MIN_LENGTH = 3;
export const KB_TITLE_MAX_LENGTH = 160;
export const KB_CONTENT_MIN_LENGTH = 10;
export const KB_CONTENT_MAX_LENGTH = 200000;
export const KB_TAG_MIN_LENGTH = 1;
export const KB_TAG_MAX_LENGTH = 40;
export const KB_MAX_TAGS = 20;
export const KB_SEARCH_MAX_LENGTH = 120;
export const CHATBOT_MESSAGE_MIN_LENGTH = 2;
export const CHATBOT_MESSAGE_MAX_LENGTH = 1000;
export const CHATBOT_HISTORY_CONTENT_MIN_LENGTH = 1;
export const CHATBOT_HISTORY_CONTENT_MAX_LENGTH = 1000;
export const CHATBOT_MAX_HISTORY_MESSAGES = 10;

// Blog limits
export const BLOG_TITLE_MIN_LENGTH = 3;
export const BLOG_TITLE_MAX_LENGTH = 160;
export const BLOG_EXCERPT_MIN_LENGTH = 10;
export const BLOG_EXCERPT_MAX_LENGTH = 400;
export const BLOG_CONTENT_MIN_LENGTH = 10;
export const BLOG_CONTENT_MAX_LENGTH = 50000;
export const BLOG_CATEGORY_MIN_LENGTH = 2;
export const BLOG_CATEGORY_MAX_LENGTH = 50;
export const BLOG_TAG_MIN_LENGTH = 1;
export const BLOG_TAG_MAX_LENGTH = 30;
export const BLOG_MAX_TAGS = 10;
export const BLOG_HIGHLIGHT_MAX_LENGTH = 300;
export const BLOG_SLUG_MIN_LENGTH = 1;
export const BLOG_SLUG_MAX_LENGTH = 200;

// Support Ticket limits
export const SUPPORT_NAME_MIN_LENGTH = 2;
export const SUPPORT_NAME_MAX_LENGTH = 80;
export const SUPPORT_SUBJECT_MIN_LENGTH = 3;
export const SUPPORT_SUBJECT_MAX_LENGTH = 120;
export const SUPPORT_MESSAGE_MIN_LENGTH = 10;
export const SUPPORT_MESSAGE_MAX_LENGTH = 2000;
export const SUPPORT_ORDER_REF_MAX_LENGTH = 60;
export const SUPPORT_ADMIN_NOTE_MAX_LENGTH = 1000;

// Dashboard & Activity Log limits
export const MINIMUM_YEAR_VALUE = 1000;
export const MAXIMUM_YEAR_VALUE = 9999;
export const MIN_TZ_OFFSET_MINUTES = -840;
export const MAX_TZ_OFFSET_MINUTES = 840;
export const EVENT_LOG_ACTION_TYPE_MAX_LENGTH = 80;
export const EVENT_LOG_RESOURCE_MAX_LENGTH = 60;

// Feature Settings / Showcase limits
export const MAX_LANDING_BANNER_IMAGES = 4;
export const MAX_LANDING_SPOTLIGHT_DISHES = 3;

// Pagination, calendar & regex patterns used across validation schemas
export const MIN_PAGINATION_VALUE = 1;
export const MAX_PAGINATION_LIMIT = 100;
export const DAYS_IN_WEEK = 7;
export const MIN_PHONE_DIGITS = 7;
export const MAX_PHONE_DIGITS = 15;

export const MONGO_OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
export const TEN_DIGIT_PHONE_REGEX = /^\d{10}$/;
export const PERMISSION_NAME_REGEX = /^[a-z_]+(:[a-z_]+)+$/;
export const EMAIL_OR_PHONE_REGEX = /(^[^\s@]+@[^\s@]+\.[^\s@]+$)|(^[+\d][\d\s-]{6,18}$)/;
export const PHONE_INTERNATIONAL_REGEX = /^[+\d][\d\s-]{6,18}$/;
