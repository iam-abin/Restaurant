import makeApiCall from '../apiCall';
import featureSettingsApiUrls from '../urls/featureSettings';
import {
    IBranchFeatureSettings,
    IBranchFeatureSettingsResponse,
    ILandingShowcaseResponse,
    IPlatformFeatureSettings,
    IResponse,
} from '../../types';

export const getPublicPlatformFeaturesApi = async (): Promise<IResponse<IPlatformFeatureSettings>> => {
    return makeApiCall<IPlatformFeatureSettings>('get', featureSettingsApiUrls.publicPlatformUrl);
};

export const getPublicBranchFeaturesApi = async (
    restaurantId: string,
): Promise<IResponse<IBranchFeatureSettingsResponse>> => {
    return makeApiCall<IBranchFeatureSettingsResponse>(
        'get',
        featureSettingsApiUrls.publicBranchUrl(restaurantId),
    );
};

export const getPlatformFeaturesApi = async (): Promise<IResponse<IPlatformFeatureSettings>> => {
    return makeApiCall<IPlatformFeatureSettings>('get', featureSettingsApiUrls.platformUrl);
};

export const updatePlatformFeaturesApi = async (
    features: IPlatformFeatureSettings,
): Promise<IResponse<IPlatformFeatureSettings>> => {
    return makeApiCall<IPlatformFeatureSettings>('put', featureSettingsApiUrls.platformUrl, features);
};

export const getBranchFeaturesApi = async (
    restaurantId: string,
): Promise<IResponse<IBranchFeatureSettingsResponse>> => {
    return makeApiCall<IBranchFeatureSettingsResponse>('get', featureSettingsApiUrls.branchUrl(restaurantId));
};

export const updateBranchFeaturesApi = async (
    restaurantId: string,
    features: IBranchFeatureSettings,
): Promise<IResponse<IBranchFeatureSettingsResponse>> => {
    return makeApiCall<IBranchFeatureSettingsResponse>(
        'put',
        featureSettingsApiUrls.branchUrl(restaurantId),
        features,
    );
};

export const resetBranchFeaturesApi = async (
    restaurantId: string,
): Promise<IResponse<IBranchFeatureSettingsResponse>> => {
    return makeApiCall<IBranchFeatureSettingsResponse>(
        'post',
        featureSettingsApiUrls.resetBranchUrl(restaurantId),
    );
};

export const getPublicLandingShowcaseApi = async (): Promise<IResponse<ILandingShowcaseResponse>> => {
    return makeApiCall<ILandingShowcaseResponse>('get', featureSettingsApiUrls.publicLandingShowcaseUrl);
};

export const getPlatformLandingShowcaseApi = async (): Promise<IResponse<ILandingShowcaseResponse>> => {
    return makeApiCall<ILandingShowcaseResponse>('get', featureSettingsApiUrls.platformLandingShowcaseUrl);
};

export const updatePlatformLandingShowcaseApi = async (payload: {
    bannerSlots: Array<{ kind: 'existing'; url: string }>;
    spotlightProductIds: string[];
}): Promise<IResponse<ILandingShowcaseResponse>> => {
    return makeApiCall<ILandingShowcaseResponse>(
        'put',
        featureSettingsApiUrls.platformLandingShowcaseUrl,
        payload,
    );
};
