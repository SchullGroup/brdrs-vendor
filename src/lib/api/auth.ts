import { api, type AuthResponse } from "./client";
import { getSession, setSession } from "./session";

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

// The backend has no sign-out endpoint; dropping the tokens is all there is.
export const signOut = () => setSession(null);
