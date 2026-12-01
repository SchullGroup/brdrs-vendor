import { api, type AuthResponse } from "./client";
import { getSession, setSession } from "./session";
import { setWorkspace } from "./workspace";

// Vendor-portal tokens: they only work on /vendor/* and /auth/change-password.
export async function signIn(email: string, password: string, remember: boolean) {
  const { accessToken, refreshToken, user } = await api.post<AuthResponse>(
    "/vendor/auth/login",
    { email, password },
    { auth: false },
  );
  const session = { accessToken, refreshToken, mustChangePassword: user.mustChangePassword, remember };
  setSession(session);
  return session;
}

export async function changePassword(oldPassword: string, newPassword: string) {
  await api.post("/auth/change-password", { oldPassword, newPassword, confirmNewPassword: newPassword });
  const session = getSession();
  if (session) setSession({ ...session, mustChangePassword: false });
}

// The backend has no sign-out endpoint; dropping the tokens is all there is. The next person
// to sign in here starts from their own default vendor and branch.
export function signOut() {
  setSession(null);
  setWorkspace({ vendorId: null, branchId: null });
}

// Password reset is the general BRDRS account flow (/auth), so it changes the password the person
// also uses in the BRDRS app. The backend answers the same whether or not the email has an account,
// and emails a 6-digit code that lasts 10 minutes.
export const requestPasswordReset = (email: string) => api.post("/auth/forgot-password", { email }, { auth: false });

export const resendPasswordResetCode = (email: string) =>
  api.post("/auth/resend-otp", { email, type: "PASSWORD_RESET" }, { auth: false });

// Also clears a temporary password, so signing in afterwards goes straight to the portal.
export const resetPassword = (email: string, otp: string, newPassword: string) =>
  api.post("/auth/reset-password", { email, otp, newPassword, confirmPassword: newPassword }, { auth: false });
