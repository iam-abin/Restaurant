import express, { Router } from 'express';
import { container } from 'tsyringe';
import { checkCurrentUser, auth, validateRequest, rateLimiter } from '../middlewares';
import { addRatingSchema } from '../validations';
import { RatingController } from '../controllers';
import { PERMISSIONS } from '../constants';

const ratingController = container.resolve(RatingController);
const router: Router = express.Router();

router.post(
    '/',
    checkCurrentUser,
    auth(PERMISSIONS.RATING_CREATE),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ body: addRatingSchema }),
    ratingController.addRating,
);

export { router as ratingRoutes };
