import { NextFunction, Request, Response } from 'express';
import multer, { Multer, StorageEngine } from 'multer';
import path from 'path';
import { BadRequestError } from '../errors';
import { SUPPORTED_KB_FILE_EXTENSIONS } from '../helpers/knowledge-file-parser.helper';

const storage: StorageEngine = multer.memoryStorage(); // Store in memory instead of public folder

const limits = { fileSize: 10 * 1024 * 1024 }; // 10 MB limit (adjust as needed)

const allowedImageFormats: string[] = ['.jpg', '.jpeg', '.png'];

// eslint-disable-next-line  @typescript-eslint/no-explicit-any
const fileFilter = (req: Request, file: Express.Multer.File, cb: any) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const mimeType = file.mimetype;

    if (!allowedImageFormats.includes(extension) || !mimeType.startsWith('image/')) {
        cb(new Error(`${extension} is unsupported file type! Only jpeg, jgp, and png are allowed.`), false);
        return;
    }
    cb(null, true);
};

const multerUpload: Multer = multer({
    storage,
    limits,
    fileFilter,
});

const kbFileUpload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        if (!(SUPPORTED_KB_FILE_EXTENSIONS as readonly string[]).includes(extension)) {
            cb(
                new BadRequestError(
                    `Unsupported file format. Allowed: ${SUPPORTED_KB_FILE_EXTENSIONS.join(', ')}`,
                ),
            );
            return;
        }
        cb(null, true);
    },
});

export const uploadKnowledgeFileMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    kbFileUpload.single('file')(req, res, (err: unknown) => {
        if (err instanceof multer.MulterError) {
            if (err.code === 'LIMIT_FILE_SIZE') {
                next(new BadRequestError('Uploaded file must not exceed 5 MB'));
                return;
            }
            next(new BadRequestError(err.message));
            return;
        }
        next(err);
    });
};

export { multerUpload };
