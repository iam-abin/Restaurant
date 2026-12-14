import express, { Router } from 'express';
import { container } from 'tsyringe';
import { AuthController } from '../controllers';
import {
    resendOtpRequestBodyValidator,
    signinRequestBodyValidator,
    signupRequestBodyValidator,
    verifyOtpRequestBodyValidator,
    forgotPasswordRequestBodyValidator,
    resetPasswordRequestBodyValidator,
    verifyTokenRequestBodyValidator,
    mongoIdParamsValidator,
    googleAuthRequestBodyValidator,
} from '../utils';
import { auth, checkCurrentUser, rateLimiter, validateRequest } from '../middlewares';
import { PERMISSIONS } from '../constants';

const authController = container.resolve(AuthController);
const router: Router = express.Router();

router.post(
    '/signin',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    signinRequestBodyValidator,
    validateRequest,
    authController.signin,
);

router.post('/refresh', rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }), authController.refresh);

router.post(
    '/signup',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 15 }),
    signupRequestBodyValidator,
    validateRequest,
    authController.signup,
);

router.post(
    '/google',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    googleAuthRequestBodyValidator,
    validateRequest,
    authController.googleAuth,
);

router.post(
    '/verify/otp',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 15 }),
    verifyOtpRequestBodyValidator,
    validateRequest,
    authController.verifyOtp,
);

router.post(
    '/resend-otp',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 10 }),
    resendOtpRequestBodyValidator,
    validateRequest,
    authController.resendOtp,
);

router.post(
    '/password/forgot',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 10 }),
    forgotPasswordRequestBodyValidator,
    validateRequest,
    authController.forgotPassword,
);

router.post(
    '/verify/reset-token',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    verifyTokenRequestBodyValidator,
    validateRequest,
    authController.verifyResetToken,
);

router.post(
    '/password/reset',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 10 }),
    resetPasswordRequestBodyValidator,
    validateRequest,
    authController.resetPassword,
);

router.patch(
    '/block-unblock/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.USER_BLOCK),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    mongoIdParamsValidator('userId'),
    validateRequest,
    authController.blockUnblockUser,
);

router.post('/logout', rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }), authController.logout);

export { router as authRoutes };
