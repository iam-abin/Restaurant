import makeApiCall from '../apiCall';
import storageApiUrls from '../urls/storage';
import { IResponse } from '../../types/api';

export type S3UploadCategory = 'menus' | 'restaurants' | 'profiles' | 'blogs' | 'banners' | 'knowledge_base';

export interface IPresignedUploadResponse {
    uploadUrl: string;
    fileUrl: string;
    key: string;
    folder: string;
    expiresIn: number;
}

export const getPresignedUploadUrlApi = async (payload: {
    category: S3UploadCategory;
    fileName: string;
    contentType: string;
    fileSize: number;
}): Promise<IResponse<IPresignedUploadResponse>> => {
    return makeApiCall<IPresignedUploadResponse>('post', storageApiUrls.presignedUploadUrl, payload);
};

export const deleteS3ObjectApi = async (urlOrKey: string): Promise<IResponse<{ deleted: boolean }>> => {
    return makeApiCall<{ deleted: boolean }>('delete', storageApiUrls.deleteObjectUrl, { urlOrKey });
};

/**
 * Requests a short-lived S3 presigned PUT URL from the backend (enforcing size & type)
 * and uploads the file directly from the browser into its S3 folder.
 */
export const uploadFileDirectlyToS3 = async (
    category: S3UploadCategory,
    file: File,
): Promise<IPresignedUploadResponse> => {
    if (!file || file.size <= 0) {
        throw new Error('Selected file cannot be empty');
    }

    const contentType = file.type || 'application/octet-stream';
    const presignRes = await getPresignedUploadUrlApi({
        category,
        fileName: file.name,
        contentType,
        fileSize: file.size,
    });

    const data = presignRes.data;
    if (!data?.uploadUrl || !data?.fileUrl || !data?.key) {
        throw new Error('Failed to generate S3 presigned upload URL');
    }

    const putResponse = await fetch(data.uploadUrl, {
        method: 'PUT',
        headers: {
            'Content-Type': contentType,
        },
        body: file,
    });

    if (!putResponse.ok) {
        throw new Error(`Direct upload to AWS S3 failed (HTTP ${putResponse.status})`);
    }

    return data;
};
