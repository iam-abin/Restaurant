import { BlogTemplate } from '../../types';

export interface IBlogTemplateConfig {
    key: BlogTemplate;
    name: string;
    description: string;
    badge: string;
    highlightLabel: string;
    highlightPlaceholder: string;
    defaultCategory: string;
    starterHtml: string;
}

export const BLOG_TEMPLATE_CONFIGS: readonly IBlogTemplateConfig[] = [
    {
        key: 'editorial',
        name: 'Editorial Feature',
        description: 'Wide hero cover image with magazine-style long-form storytelling.',
        badge: 'Classic Hero',
        highlightLabel: 'Editorial Pull Quote (optional)',
        highlightPlaceholder: 'e.g. Great food starts with local seasonal ingredients and patient craft.',
        defaultCategory: 'Culture & Stories',
        starterHtml:
            '<h2>The Story Behind the Table</h2><p>Introduce your story here with an engaging opening paragraph that sets the mood for readers.</p><blockquote>Highlight a memorable quote or insight from your kitchen or team.</blockquote><h3>What Makes It Special</h3><ul><li>Locally sourced ingredients crafted fresh daily</li><li>Balanced flavors inspired by regional traditions</li></ul><p>Wrap up with a thoughtful takeaway for guests visiting your branches.</p>',
    },
    {
        key: 'recipe_spotlight',
        name: "Chef's Recipe Spotlight",
        description: 'Split showcase card with chef note, ingredients, and step-by-step guide.',
        badge: 'Chef Card',
        highlightLabel: "Chef's Quick Tip / Prep Note",
        highlightPlaceholder: 'e.g. Prep: 20 mins • Slow-roasted over charcoal for smoky depth',
        defaultCategory: 'Kitchen & Recipes',
        starterHtml:
            '<h2>About This Signature Dish</h2><p>Share what inspired this dish and why guests love ordering it.</p><h3>Key Ingredients</h3><ul><li>Freshly ground spices and aromatic herbs</li><li>Artisanal base prepared in-house every morning</li></ul><h3>Preparation Highlights</h3><ol><li>Marinate slowly for maximum flavor infusion.</li><li>Sear at high heat and finish with a signature glaze.</li></ol>',
    },
    {
        key: 'announcement',
        name: 'Launch & Offer Bulletin',
        description: 'Bold gradient banner layout built for new branch launches & seasonal news.',
        badge: 'Bold Banner',
        highlightLabel: 'Key Announcement Callout',
        highlightPlaceholder: 'e.g. Now Open in Indiranagar • Weekend Tasting Menu Available',
        defaultCategory: 'Announcements',
        starterHtml:
            '<h2>What Is Launching</h2><p>Share the headline details of your new outlet, seasonal menu drop, or special dining event.</p><h3>Highlights &amp; Schedule</h3><ul><li>Available across participating branches</li><li>Freshly curated seasonal pairings and combos</li></ul><p>Visit your nearest Restro branch or place an online order today.</p>',
    },
    {
        key: 'minimal_digest',
        name: 'Clean Journal Digest',
        description: 'Typography-first minimalist article layout with compact inline cover.',
        badge: 'Minimalist',
        highlightLabel: 'Summary Takeaway (optional)',
        highlightPlaceholder: 'e.g. 3 quick updates from our culinary team this month.',
        defaultCategory: 'Journal',
        starterHtml:
            '<h2>Quick Overview</h2><p>Write a crisp, focused update or weekly roundup for your community.</p><h3>Key Takeaways</h3><ul><li>First key point or milestone</li><li>Second key point or upcoming change</li></ul><p>Thanks for dining with us!</p>',
    },
];

export const getBlogTemplateConfig = (template: BlogTemplate): IBlogTemplateConfig =>
    BLOG_TEMPLATE_CONFIGS.find((item) => item.key === template) ?? BLOG_TEMPLATE_CONFIGS[0];

export const sanitizeBlogHtml = (rawHtml: string): string => {
    if (!rawHtml) return '';
    return rawHtml
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
        .replace(
            /<(iframe|object|embed|form|input|button|textarea|select|meta|link)[\s\S]*?>[\s\S]*?<\/\1>/gi,
            '',
        )
        .replace(/<(iframe|object|embed|form|input|button|textarea|select|meta|link)[^>]*\/?>/gi, '')
        .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/(href|src)\s*=\s*(["'])\s*(javascript|vbscript|data):[^"']*\2/gi, '$1="#"');
};

export const stripHtmlText = (html: string): string =>
    html
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
