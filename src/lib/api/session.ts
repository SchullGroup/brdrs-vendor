/**
 * The signed-in vendor user's tokens. It lives outside React so the API client
 * can read the token and swap in refreshed ones; components read it with
 * useSession. Who the user is, and what they can do, comes from /vendor/me.
 *
 * "Keep me signed in" keeps it in localStorage, so it outlasts the browser for
 * as long as the 30-day refresh token. Otherwise it goes in sessionStorage and
 * ends with the tab.
 *
 * Adapted from BRDRS-Organizer's services/session.ts.
 */
import { useSyncExternalStore } from "react";

export type Session = {
  accessToken: string;
  refreshToken: string;
  // A generated password from onboarding must be replaced before any /vendor call works.
  mustChangePassword: boolean;
  remember: boolean;
};

const STORAGE_KEY = "brdrs-vendor-session";

function isSession(value: unknown): value is Session {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<Session>;
  return typeof s.accessToken === "string" && typeof s.refreshToken === "string";
}

// Storage can be blocked or full; the session then lasts until reload.
function readStored(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    for (const storage of [localStorage, sessionStorage]) {
      const raw = storage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (isSession(parsed)) return { ...parsed, mustChangePassword: Boolean(parsed.mustChangePassword) };
    }
  } catch {
    // Fall through to signed out.
  }
  return null;
}

function writeStored(session: Session | null) {
  try {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(STORAGE_KEY);
    if (session) (session.remember ? localStorage : sessionStorage).setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore: the in-memory session still works.
  }
}

let current = readStored();
const listeners = new Set<() => void>();

export const getSession = () => current;

export function setSession(session: Session | null) {
  current = session;
  writeStored(session);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Signing in or out in one tab does the same in the others (localStorage only).
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY) return;
    current = readStored();
    listeners.forEach((listener) => listener());
  });
}

/**
 * The current session, or null when signed out. `undefined` during the server
 * render and hydration, when storage can't be read yet.
 */
export function useSession(): Session | null | undefined {
  return useSyncExternalStore(subscribe, getSession, () => undefined);
}
