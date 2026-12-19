const AUTH_URL = '/auth';

const authApiUrls = {
    signinUrl: `${AUTH_URL}/signin`,
    signupUrl: `${AUTH_URL}/signup`,
    googleAuthUrl: `${AUTH_URL}/google`,
    verifyOtpUrl: `${AUTH_URL}/verify/otp`,
    resendOtpUrl: `${AUTH_URL}/resend-otp`,
    resetPasswordUrl: `${AUTH_URL}/password/reset`,
    verifyResetTokenUrl: `${AUTH_URL}/verify/reset-token`,
    forgotPasswordEmailUrl: `${AUTH_URL}/password/forgot`,
    blockUnblockUserUrl: (userId: string) => `${AUTH_URL}/block-unblock/${userId}`,
    logoutUrl: `${AUTH_URL}/logout`,
    sessionsUrl: `${AUTH_URL}/sessions`,
    revokeSessionUrl: (sessionId: string) => `${AUTH_URL}/sessions/${sessionId}`,
    logoutAllUrl: `${AUTH_URL}/logout-all`,
    adminUserSessionsUrl: (userId: string) => `${AUTH_URL}/admin/sessions/${userId}`,
    adminRevokeUserSessionUrl: (userId: string, sessionId: string) =>
        `${AUTH_URL}/admin/sessions/${userId}/${sessionId}`,
    adminLogoutAllUserSessionsUrl: (userId: string) => `${AUTH_URL}/admin/sessions/${userId}/logout-all`,
    adminImpersonateUserUrl: (userId: string) => `${AUTH_URL}/admin/impersonate/${userId}`,
    stopImpersonationUrl: `${AUTH_URL}/impersonation/stop`,
};

export default authApiUrls;
