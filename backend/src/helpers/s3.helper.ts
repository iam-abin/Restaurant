import crypto from 'crypto';
import path from 'path';
import {
    DeleteObjectCommand,
    GetObjectCommand,
    HeadObjectCommand,
    PutObjectCommand,
    S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { singleton } from 'tsyringe';
import { appConfig } from '../config/app-config';
import { BadRequestError } from '../errors';
import { winstonLogError } from '../utils';

export const S3_UPLOAD_CATEGORIES = [
    'menus',
    'restaurants',
    'profiles',
    'blogs',
    'banners',
    'knowledge_base',
] as const;

export type S3UploadCategory = (typeof S3_UPLOAD_CATEGORIES)[number];

const IMAGE_CATEGORIES = new Set<S3UploadCategory>(['menus', 'restaurants', 'profiles', 'blogs', 'banners']);

export const MAX_S3_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_S3_DOCUMENT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const KNOWLEDGE_DOC_FOLDERS: Record<string, string> = {
    '.pdf': 'documents/pdf',
    '.doc': 'documents/word',
    '.docx': 'documents/word',
    '.csv': 'documents/csv',
    '.txt': 'documents/text',
    '.md': 'documents/text',
    '.markdown': 'documents/text',
};

const KNOWN_KEY_PREFIXES = ['images/', 'documents/'];

export interface PresignedUploadResult {
    uploadUrl: string;
    fileUrl: string;
    key: string;
    folder: string;
    expiresIn: number;
}

export interface S3HelperDeps {
    client?: S3Client;
    presignPut?: (client: S3Client, command: PutObjectCommand, expiresIn: number) => Promise<string>;
}

@singleton()
export class S3Helper {
    private client: S3Client | null = null;
    private clientSignature = '';
    private depsOverride: S3HelperDeps | null = null;

    constructor() {}

    public static createForTest(deps: S3HelperDeps): S3Helper {
        const instance = new S3Helper();
        instance.depsOverride = deps;
        return instance;
    }

    private getConfig = () => {
        const region = appConfig.AWS_REGION?.trim();
        const accessKeyId = appConfig.AWS_ACCESS_KEY_ID?.trim();
        const secretAccessKey = appConfig.AWS_SECRET_ACCESS_KEY?.trim();
        const bucket = appConfig.AWS_S3_BUCKET_NAME?.trim();

        if (!region || !accessKeyId || !secretAccessKey || !bucket) {
            throw new BadRequestError(
                'AWS S3 is not configured. Set AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_S3_BUCKET_NAME in .env.',
            );
        }

        const customBase = appConfig.AWS_S3_PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
        const publicBaseUrl = customBase || `https://${bucket}.s3.${region}.amazonaws.com`;

        return { region, accessKeyId, secretAccessKey, bucket, publicBaseUrl };
    };

    private getClient = (): S3Client => {
        if (this.depsOverride?.client) return this.depsOverride.client;

        const { region, accessKeyId, secretAccessKey } = this.getConfig();
        const signature = `${region}::${accessKeyId}`;
        if (!this.client || this.clientSignature !== signature) {
            this.client = new S3Client({
                region,
                credentials: { accessKeyId, secretAccessKey },
                requestChecksumCalculation: 'WHEN_REQUIRED',
            });
            this.clientSignature = signature;
        }
        return this.client;
    };

    public validateFileSize = (category: S3UploadCategory, fileSize: number): void => {
        if (!Number.isInteger(fileSize) || fileSize <= 0) {
            throw new BadRequestError('File cannot be empty');
        }
        const maxBytes = IMAGE_CATEGORIES.has(category)
            ? MAX_S3_IMAGE_SIZE_BYTES
            : MAX_S3_DOCUMENT_SIZE_BYTES;
        if (fileSize > maxBytes) {
            const maxMb = Math.round(maxBytes / (1024 * 1024));
            throw new BadRequestError(`File size must not exceed ${maxMb} MB for ${category}`);
        }
    };

    public resolveFolder = (category: S3UploadCategory, fileName: string, contentType: string): string => {
        const ext = path.extname(fileName).toLowerCase();
        const normalizedMime = contentType.trim().toLowerCase();

        if (IMAGE_CATEGORIES.has(category)) {
            if (!ALLOWED_IMAGE_EXTENSIONS.has(ext) || !ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
                throw new BadRequestError(
                    `Unsupported image format for ${category}. Allowed: jpg, jpeg, png, webp`,
                );
            }
            return `images/${category}`;
        }

        const docFolder = KNOWLEDGE_DOC_FOLDERS[ext];
        if (!docFolder) {
            throw new BadRequestError(
                'Unsupported document format. Allowed: .pdf, .txt, .md, .doc, .docx, .csv',
            );
        }
        return docFolder;
    };

    private buildObjectKey = (folder: string, fileName: string): string => {
        const ext = path.extname(fileName).toLowerCase();
        const baseName = path
            .basename(fileName, ext)
            .toLowerCase()
            .replace(/[^a-z0-9-_]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 60);
        const safeBase = baseName || 'file';
        return `${folder}/${Date.now()}-${crypto.randomUUID()}-${safeBase}${ext}`;
    };

    public buildPublicUrl = (key: string): string => {
        const { publicBaseUrl } = this.getConfig();
        return `${publicBaseUrl}/${key.replace(/^\/+/, '')}`;
    };

    public extractKeyFromUrlOrKey = (urlOrKey?: string | null): string | null => {
        if (!urlOrKey || typeof urlOrKey !== 'string') return null;
        const trimmed = urlOrKey.trim();
        if (!trimmed) return null;

        if (KNOWN_KEY_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) {
            return trimmed;
        }

        const bucket = appConfig.AWS_S3_BUCKET_NAME?.trim();
        const customBase = appConfig.AWS_S3_PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
        try {
            const parsed = new URL(trimmed);
            const pathKey = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
            if (customBase && trimmed.startsWith(customBase)) {
                return pathKey || null;
            }
            if (
                bucket &&
                (parsed.hostname === `${bucket}.s3.amazonaws.com` ||
                    parsed.hostname.startsWith(`${bucket}.s3.`))
            ) {
                return pathKey || null;
            }
        } catch {
            return null;
        }

        return null;
    };

    public createPresignedUpload = async (params: {
        category: S3UploadCategory;
        fileName: string;
        contentType: string;
        fileSize: number;
        expiresIn?: number;
    }): Promise<PresignedUploadResult> => {
        const { bucket } = this.getConfig();
        this.validateFileSize(params.category, params.fileSize);
        const folder = this.resolveFolder(params.category, params.fileName, params.contentType);
        const key = this.buildObjectKey(folder, params.fileName);
        const expiresIn = params.expiresIn ?? 300;

        // Signing ContentLength makes AWS S3 reject any PUT upload whose actual byte size differs.
        const command = new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            ContentType: params.contentType.trim(),
            ContentLength: params.fileSize,
        });

        const client = this.getClient();
        const uploadUrl = this.depsOverride?.presignPut
            ? await this.depsOverride.presignPut(client, command, expiresIn)
            : await getSignedUrl(client, command, { expiresIn });

        return {
            uploadUrl,
            fileUrl: this.buildPublicUrl(key),
            key,
            folder,
            expiresIn,
        };
    };

    public uploadBuffer = async (params: {
        buffer: Buffer;
        fileName: string;
        contentType: string;
        category: S3UploadCategory;
    }): Promise<{ fileUrl: string; key: string; folder: string }> => {
        const { bucket } = this.getConfig();
        this.validateFileSize(params.category, params.buffer.length);
        const folder = this.resolveFolder(params.category, params.fileName, params.contentType);
        const key = this.buildObjectKey(folder, params.fileName);

        await this.getClient().send(
            new PutObjectCommand({
                Bucket: bucket,
                Key: key,
                Body: params.buffer,
                ContentType: params.contentType.trim(),
                ContentLength: params.buffer.length,
            }),
        );

        return {
            fileUrl: this.buildPublicUrl(key),
            key,
            folder,
        };
    };

    public getObjectBuffer = async (
        urlOrKey: string,
        maxBytes: number = MAX_S3_DOCUMENT_SIZE_BYTES,
    ): Promise<Buffer> => {
        const key = this.extractKeyFromUrlOrKey(urlOrKey);
        if (!key) {
            throw new BadRequestError('Invalid S3 object key or URL');
        }
        const { bucket } = this.getConfig();
        const client = this.getClient();

        const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        if (typeof head.ContentLength === 'number' && head.ContentLength > maxBytes) {
            const maxMb = Math.round(maxBytes / (1024 * 1024));
            throw new BadRequestError(`Uploaded file exceeds ${maxMb} MB maximum allowed size`);
        }

        const response = await client.send(
            new GetObjectCommand({
                Bucket: bucket,
                Key: key,
            }),
        );
        if (!response.Body) {
            throw new BadRequestError('Uploaded file could not be read from S3');
        }
        const bytes = await response.Body.transformToByteArray();
        const buffer = Buffer.from(bytes);
        if (buffer.length > maxBytes) {
            const maxMb = Math.round(maxBytes / (1024 * 1024));
            throw new BadRequestError(`Uploaded file exceeds ${maxMb} MB maximum allowed size`);
        }
        return buffer;
    };

    public deleteByUrlOrKey = async (urlOrKey?: string | null): Promise<boolean> => {
        const key = this.extractKeyFromUrlOrKey(urlOrKey);
        if (!key) return false;

        try {
            const { bucket } = this.getConfig();
            await this.getClient().send(
                new DeleteObjectCommand({
                    Bucket: bucket,
                    Key: key,
                }),
            );
            return true;
        } catch (error: unknown) {
            winstonLogError(
                error instanceof Error ? error : new Error(String(error)),
                `S3 deleteObject (${key})`,
            );
            return false;
        }
    };

    public deleteIfReplaced = async (oldUrl?: string | null, nextUrl?: string | null): Promise<void> => {
        if (!oldUrl || oldUrl === nextUrl) return;
        await this.deleteByUrlOrKey(oldUrl);
    };

    public uploadMulterFile = async (
        file: Express.Multer.File,
        category: S3UploadCategory,
    ): Promise<string> => {
        const uploaded = await this.uploadBuffer({
            buffer: file.buffer,
            fileName: file.originalname || 'upload.jpg',
            contentType: file.mimetype || 'image/jpeg',
            category,
        });
        return uploaded.fileUrl;
    };

    public uploadBase64Image = async (dataUrl: string, category: S3UploadCategory): Promise<string> => {
        const match = /^data:image\/([a-zA-Z0-9]+);base64,([^\s,]+)$/.exec(dataUrl.trim());
        if (!match) {
            throw new BadRequestError('Invalid Base64 image string');
        }
        const subtype = match[1].toLowerCase();
        const ext = subtype === 'jpeg' ? 'jpg' : subtype;
        const uploaded = await this.uploadBuffer({
            buffer: Buffer.from(match[2], 'base64'),
            fileName: `upload.${ext}`,
            contentType: `image/${subtype === 'jpg' ? 'jpeg' : subtype}`,
            category,
        });
        return uploaded.fileUrl;
    };
}
