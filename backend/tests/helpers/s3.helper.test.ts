import 'reflect-metadata';
import { DeleteObjectCommand, HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { BadRequestError } from '../../src/errors';
import { MAX_S3_DOCUMENT_SIZE_BYTES, MAX_S3_IMAGE_SIZE_BYTES } from '../../src/constants';
import { S3Helper } from '../../src/helpers/s3.helper';

jest.mock('../../src/config/app-config', () => ({
    appConfig: {
        NODE_ENVIRONMENT: 'test',
        AWS_REGION: 'ap-south-1',
        AWS_ACCESS_KEY_ID: 'AKIATESTKEY123',
        AWS_SECRET_ACCESS_KEY: 'test-secret-key',
        AWS_S3_BUCKET_NAME: 'restro-media-bucket',
        AWS_S3_PUBLIC_BASE_URL: '',
    },
}));

describe('S3Helper', () => {
    const createTestHelper = () => {
        const send = jest.fn().mockResolvedValue({});
        const presignPut = jest
            .fn()
            .mockResolvedValue('https://restro-media-bucket.s3.ap-south-1.amazonaws.com/presigned-put');
        const helper = S3Helper.createForTest({
            client: { send } as never,
            presignPut,
        });
        return { helper, send, presignPut };
    };

    test('assigns separate S3 folders and signs exact ContentLength for each file type', async () => {
        const { helper, presignPut } = createTestHelper();

        const menuRes = await helper.createPresignedUpload({
            category: 'menus',
            fileName: 'Masala Dosa.png',
            contentType: 'image/png',
            fileSize: 204800,
        });
        expect(menuRes.folder).toBe('images/menus');
        expect(menuRes.key).toMatch(/^images\/menus\/\d+-[0-9a-f-]+-masala-dosa\.png$/);
        expect(menuRes.uploadUrl).toContain('presigned-put');
        const signedCommand = presignPut.mock.calls[0][1] as PutObjectCommand;
        expect(signedCommand).toBeInstanceOf(PutObjectCommand);
        expect(signedCommand.input.ContentLength).toBe(204800);

        const pdfRes = await helper.createPresignedUpload({
            category: 'knowledge_base',
            fileName: 'Policies.pdf',
            contentType: 'application/pdf',
            fileSize: 512000,
        });
        expect(pdfRes.folder).toBe('documents/pdf');

        const wordRes = await helper.createPresignedUpload({
            category: 'knowledge_base',
            fileName: 'Guide.docx',
            contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            fileSize: 120000,
        });
        expect(wordRes.folder).toBe('documents/word');

        const csvRes = await helper.createPresignedUpload({
            category: 'knowledge_base',
            fileName: 'Prices.csv',
            contentType: 'text/csv',
            fileSize: 4096,
        });
        expect(csvRes.folder).toBe('documents/csv');

        const mdRes = await helper.createPresignedUpload({
            category: 'knowledge_base',
            fileName: 'FAQ.md',
            contentType: 'text/markdown',
            fileSize: 2048,
        });
        expect(mdRes.folder).toBe('documents/text');
    });

    test('enforces max file size (10 MB images, 5 MB KB docs) and rejects empty or invalid files', async () => {
        const { helper, send } = createTestHelper();

        await expect(
            helper.createPresignedUpload({
                category: 'profiles',
                fileName: 'avatar.jpg',
                contentType: 'image/jpeg',
                fileSize: 0,
            }),
        ).rejects.toThrow(BadRequestError);

        await expect(
            helper.createPresignedUpload({
                category: 'menus',
                fileName: 'huge.png',
                contentType: 'image/png',
                fileSize: MAX_S3_IMAGE_SIZE_BYTES + 1,
            }),
        ).rejects.toThrow(BadRequestError);

        await expect(
            helper.createPresignedUpload({
                category: 'knowledge_base',
                fileName: 'huge.pdf',
                contentType: 'application/pdf',
                fileSize: MAX_S3_DOCUMENT_SIZE_BYTES + 1,
            }),
        ).rejects.toThrow(BadRequestError);

        await expect(
            helper.createPresignedUpload({
                category: 'profiles',
                fileName: 'payload.exe',
                contentType: 'application/octet-stream',
                fileSize: 1024,
            }),
        ).rejects.toThrow(BadRequestError);

        // Verify getObjectBuffer checks HeadObjectContentLength before downloading
        send.mockResolvedValueOnce({ ContentLength: MAX_S3_DOCUMENT_SIZE_BYTES + 10 });
        await expect(helper.getObjectBuffer('documents/pdf/oversized.pdf')).rejects.toThrow(BadRequestError);
        expect(send.mock.calls[0][0]).toBeInstanceOf(HeadObjectCommand);
    });

    test('extracts S3 keys safely and deletes old S3 objects only when replaced', async () => {
        const { helper, send } = createTestHelper();
        const oldUrl =
            'https://restro-media-bucket.s3.ap-south-1.amazonaws.com/images/profiles/old-avatar.jpg';
        const newUrl =
            'https://restro-media-bucket.s3.ap-south-1.amazonaws.com/images/profiles/new-avatar.jpg';

        await helper.deleteIfReplaced(oldUrl, oldUrl);
        expect(send).not.toHaveBeenCalled();

        await helper.deleteIfReplaced(oldUrl, newUrl);
        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][0]).toBeInstanceOf(DeleteObjectCommand);

        const externalCleared = await helper.deleteByUrlOrKey(
            'https://external-cdn.example.com/images/old.jpg',
        );
        expect(externalCleared).toBe(false);
    });
});
