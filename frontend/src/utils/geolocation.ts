export interface IDetectedLocation {
    address: string;
    city: string;
    country: string;
    latitude: number;
    longitude: number;
}

interface INominatimAddress {
    house_number?: string;
    road?: string;
    pedestrian?: string;
    residential?: string;
    neighbourhood?: string;
    suburb?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    state_district?: string;
    county?: string;
    country?: string;
}

interface INominatimResponse {
    display_name?: string;
    address?: INominatimAddress;
}

interface IBigDataCloudResponse {
    locality?: string;
    city?: string;
    principalSubdivision?: string;
    countryName?: string;
}

const truncateField = (value: string, maxLength = 50): string => {
    const cleaned = value.trim();
    if (cleaned.length <= maxLength) return cleaned;
    return cleaned.slice(0, maxLength).trim();
};

const getCurrentPositionAsync = (): Promise<GeolocationPosition> => {
    return new Promise((resolve, reject) => {
        if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
            reject(new Error('Geolocation is not supported by your browser.'));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => resolve(position),
            (error) => {
                if (error.code === error.PERMISSION_DENIED) {
                    reject(new Error('Location permission denied. Please enable location access.'));
                } else if (error.code === error.POSITION_UNAVAILABLE) {
                    reject(new Error('Current location is unavailable right now.'));
                } else if (error.code === error.TIMEOUT) {
                    reject(new Error('Location request timed out. Please try again.'));
                } else {
                    reject(new Error('Unable to detect your current location.'));
                }
            },
            {
                enableHighAccuracy: true,
                timeout: 12000,
                maximumAge: 60000,
            },
        );
    });
};

const reverseGeocodeNominatim = async (
    latitude: number,
    longitude: number,
): Promise<Pick<IDetectedLocation, 'address' | 'city' | 'country'>> => {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        latitude,
    )}&lon=${encodeURIComponent(longitude)}&addressdetails=1`;

    const response = await fetch(url, {
        headers: { Accept: 'application/json', 'Accept-Language': 'en' },
    });
    if (!response.ok) {
        throw new Error('Nominatim lookup failed');
    }

    const data = (await response.json()) as INominatimResponse;
    const addr = data.address ?? {};

    const streetParts = [
        addr.house_number,
        addr.road || addr.pedestrian || addr.residential,
        addr.neighbourhood || addr.suburb,
    ].filter(Boolean);

    const rawAddress =
        streetParts.length > 0
            ? streetParts.join(', ')
            : (data.display_name || '').split(',').slice(0, 2).join(',');
    const rawCity =
        addr.city ||
        addr.town ||
        addr.village ||
        addr.municipality ||
        addr.state_district ||
        addr.county ||
        '';
    const rawCountry = addr.country || '';

    return {
        address: truncateField(rawAddress),
        city: truncateField(rawCity),
        country: truncateField(rawCountry),
    };
};

const reverseGeocodeFallback = async (
    latitude: number,
    longitude: number,
): Promise<Pick<IDetectedLocation, 'address' | 'city' | 'country'>> => {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
        latitude,
    )}&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`;

    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
        throw new Error('Fallback geocoding failed');
    }

    const data = (await response.json()) as IBigDataCloudResponse;
    const city = data.city || data.locality || data.principalSubdivision || '';
    const address = [data.locality, data.city].filter(Boolean).join(', ');

    return {
        address: truncateField(address),
        city: truncateField(city),
        country: truncateField(data.countryName || ''),
    };
};

/**
 * Prompts the browser for current GPS/network coordinates and reverse-geocodes
 * them into trimmed address, city, and country strings (max 50 chars each).
 */
export const detectCurrentLocation = async (): Promise<IDetectedLocation> => {
    const position = await getCurrentPositionAsync();
    const { latitude, longitude } = position.coords;

    try {
        const resolved = await reverseGeocodeNominatim(latitude, longitude);
        if (resolved.city || resolved.country || resolved.address) {
            return { ...resolved, latitude, longitude };
        }
    } catch {
        // Fall back cleanly if Nominatim fails or throttles
    }

    const fallback = await reverseGeocodeFallback(latitude, longitude);
    if (!fallback.city && !fallback.country && !fallback.address) {
        throw new Error('Could not resolve address from your coordinates.');
    }

    return { ...fallback, latitude, longitude };
};
