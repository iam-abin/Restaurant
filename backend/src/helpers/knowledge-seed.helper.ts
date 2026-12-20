import { StarterKnowledgeSeedItem } from '../constants';

export type { StarterKnowledgeSeedItem };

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
