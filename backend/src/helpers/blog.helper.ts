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
        .replace(/(href|src)\s*=\s*(["'])\s*(javascript|vbscript|data):[^"']*\2/gi, '$1="#"')
        .trim();
};

export const stripHtmlToPlainText = (html: string): string => {
    return html
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
};

export const calculateReadingTimeMinutes = (htmlContent: string): number => {
    const plainText = stripHtmlToPlainText(htmlContent);
    if (!plainText) return 1;
    const words = plainText.split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200));
};

export const slugifyTitle = (title: string): string => {
    const slug = title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
    return slug || `blog-post-${Date.now()}`;
};
