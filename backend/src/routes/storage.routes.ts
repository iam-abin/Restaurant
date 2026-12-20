import express, { Router } from 'express';
import { container } from 'tsyringe';
import { StorageController } from '../controllers';
import { checkCurrentUser, rateLimiter, validateRequest } from '../middlewares';
import { deleteStorageObjectSchema, presignedUploadSchema } from '../validations';

const storageController = container.resolve(StorageController);
const router: Router = express.Router();

router.post(
    '/presigned-upload',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 120 }),
    validateRequest({ body: presignedUploadSchema }),
    storageController.createPresignedUploadUrl,
);

router.delete(
    '/object',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 80 }),
    validateRequest({ body: deleteStorageObjectSchema }),
    storageController.deleteObject,
);

export { router as storageRoutes };
