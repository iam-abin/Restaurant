const SETTINGS_URL = '/settings';

const featureSettingsApiUrls = {
    publicPlatformUrl: `${SETTINGS_URL}/public`,
    publicBranchUrl: (restaurantId: string) => `${SETTINGS_URL}/public/branches/${restaurantId}`,
    publicLandingShowcaseUrl: `${SETTINGS_URL}/public/landing-showcase`,
    platformUrl: `${SETTINGS_URL}/platform`,
    platformLandingShowcaseUrl: `${SETTINGS_URL}/platform/landing-showcase`,
    branchUrl: (restaurantId: string) => `${SETTINGS_URL}/branches/${restaurantId}`,
    resetBranchUrl: (restaurantId: string) => `${SETTINGS_URL}/branches/${restaurantId}/reset`,
};

export default featureSettingsApiUrls;
