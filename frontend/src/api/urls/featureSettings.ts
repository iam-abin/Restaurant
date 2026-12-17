const SETTINGS_URL = '/settings';

const featureSettingsApiUrls = {
    publicPlatformUrl: `${SETTINGS_URL}/public`,
    publicBranchUrl: (restaurantId: string) => `${SETTINGS_URL}/public/branches/${restaurantId}`,
    platformUrl: `${SETTINGS_URL}/platform`,
    branchUrl: (restaurantId: string) => `${SETTINGS_URL}/branches/${restaurantId}`,
    resetBranchUrl: (restaurantId: string) => `${SETTINGS_URL}/branches/${restaurantId}/reset`,
};

export default featureSettingsApiUrls;
