import { Request, Response } from 'express';
import { autoInjectable } from 'tsyringe';
import { HTTP_STATUS_CODE } from '../constants';
import { ForbiddenError, NotAuthorizedError } from '../errors';
import { S3Helper, S3UploadCategory } from '../helpers/s3.helper';
import { UserRole } from '../types';
import { createSuccessResponse } from '../utils';

const ADMIN_CATEGORIES = new Set<S3UploadCategory>(['menus', 'restaurants']);
const SUPER_ADMIN_CATEGORIES = new Set<S3UploadCategory>(['blogs', 'banners', 'knowledge_base']);
const ADMIN_ROLES = new Set<UserRole>([UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.BRANCH_ADMIN]);

@autoInjectable()
export class StorageController {
    constructor(private readonly s3Helper: S3Helper) {}

    private assertCategoryAccess = (role: UserRole, category: S3UploadCategory): void => {
        if (SUPER_ADMIN_CATEGORIES.has(category) && role !== UserRole.SUPER_ADMIN) {
            throw new ForbiddenError(`Only Super Admin can manage ${category} files`);
        }
        if (ADMIN_CATEGORIES.has(category) && !ADMIN_ROLES.has(role)) {
            throw new ForbiddenError(`Insufficient role permissions for ${category} uploads`);
        }
    };

    private assertKeyAccess = (role: UserRole, key: string): void => {
        if (key.startsWith('images/menus/') || key.startsWith('images/restaurants/')) {
            if (!ADMIN_ROLES.has(role)) {
                throw new ForbiddenError('Insufficient role permissions to delete this asset');
            }
            return;
        }
        if (
            key.startsWith('images/blogs/') ||
            key.startsWith('images/banners/') ||
            key.startsWith('documents/')
        ) {
            if (role !== UserRole.SUPER_ADMIN) {
                throw new ForbiddenError('Only Super Admin can delete this asset');
            }
        }
    };

    public createPresignedUploadUrl = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser?.userId) throw new NotAuthorizedError('Cannot access protected route');
        const { category, fileName, contentType, fileSize } = req.body as {
            category: S3UploadCategory;
            fileName: string;
            contentType: string;
            fileSize: number;
        };

        this.assertCategoryAccess(req.currentUser.role, category);

        const result = await this.s3Helper.createPresignedUpload({
            category,
            fileName,
            contentType,
            fileSize,
        });

        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse('Presigned upload URL generated successfully', result),
        );
    };

    public deleteObject = async (req: Request, res: Response): Promise<void> => {
        if (!req.currentUser?.userId) throw new NotAuthorizedError('Cannot access protected route');
        const { urlOrKey } = req.body as { urlOrKey: string };

        const extractedKey = this.s3Helper.extractKeyFromUrlOrKey(urlOrKey);
        if (extractedKey) {
            this.assertKeyAccess(req.currentUser.role, extractedKey);
        }

        const deleted = await this.s3Helper.deleteByUrlOrKey(urlOrKey);
        res.status(HTTP_STATUS_CODE.OK).json(
            createSuccessResponse(
                deleted ? 'File deleted from S3 successfully' : 'No matching S3 object to delete',
                { deleted },
            ),
        );
    };
}
