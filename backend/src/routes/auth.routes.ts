import express, { Router } from 'express';
import { container } from 'tsyringe';
import { AuthController } from '../controllers';
import {
    adminRevokeSessionParamsSchema,
    adminSessionUserParamsSchema,
    forgotPasswordSchema,
    googleAuthSchema,
    mongoIdParamsSchema,
    resendOtpSchema,
    resetPasswordSchema,
    sessionIdParamsSchema,
    signinSchema,
    signupSchema,
    verifyOtpSchema,
    verifyTokenSchema,
} from '../validations';
import { auth, checkCurrentUser, rateLimiter, validateRequest } from '../middlewares';
import { PERMISSIONS } from '../constants';
import { UserRole } from '../types';

const authController = container.resolve(AuthController);
const router: Router = express.Router();

router.post(
    '/signin',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    validateRequest({ body: signinSchema }),
    authController.signin,
);

router.post('/refresh', rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }), authController.refresh);

router.post(
    '/signup',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 15 }),
    validateRequest({ body: signupSchema }),
    authController.signup,
);

router.post(
    '/google',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    validateRequest({ body: googleAuthSchema }),
    authController.googleAuth,
);

router.post(
    '/verify/otp',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 15 }),
    validateRequest({ body: verifyOtpSchema }),
    authController.verifyOtp,
);

router.post(
    '/resend-otp',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 10 }),
    validateRequest({ body: resendOtpSchema }),
    authController.resendOtp,
);

router.post(
    '/password/forgot',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 10 }),
    validateRequest({ body: forgotPasswordSchema }),
    authController.forgotPassword,
);

router.post(
    '/verify/reset-token',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    validateRequest({ body: verifyTokenSchema }),
    authController.verifyResetToken,
);

router.post(
    '/password/reset',
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 10 }),
    validateRequest({ body: resetPasswordSchema }),
    authController.resetPassword,
);

router.patch(
    '/block-unblock/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.USER_BLOCK),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ params: mongoIdParamsSchema('userId') }),
    authController.blockUnblockUser,
);

router.post('/logout', rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }), authController.logout);

router.get(
    '/sessions',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    authController.getSessions,
);

router.delete(
    '/sessions/:sessionId',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ params: sessionIdParamsSchema }),
    authController.revokeSession,
);

router.post(
    '/logout-all',
    checkCurrentUser,
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 20 }),
    authController.logoutAllSessions,
);

router.get(
    '/admin/sessions/:userId',
    checkCurrentUser,
    auth(PERMISSIONS.SESSION_READ, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 60 }),
    validateRequest({ params: adminSessionUserParamsSchema }),
    authController.getAdminUserSessions,
);

router.post(
    '/admin/sessions/:userId/logout-all',
    checkCurrentUser,
    auth(PERMISSIONS.SESSION_REVOKE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ params: adminSessionUserParamsSchema }),
    authController.logoutAllAdminUserSessions,
);

router.delete(
    '/admin/sessions/:userId/:sessionId',
    checkCurrentUser,
    auth(PERMISSIONS.SESSION_REVOKE, { allowedRoles: [UserRole.SUPER_ADMIN] }),
    rateLimiter({ windowMs: 15 * 60 * 1000, limit: 30 }),
    validateRequest({ params: adminRevokeSessionParamsSchema }),
    authController.revokeAdminUserSession,
);

export { router as authRoutes };
