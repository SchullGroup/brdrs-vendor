/**
 * Calls BRDRS-BACKEND (docs/api-endpoints.md). Every response comes wrapped as
 *
 *   success: { success: true, message, data }
 *   failure: { success: false, message, errors?, code?, facts? }
 *
 * where `errors` (validation, status 400) are "<dotted.path>: <message>"
 * strings. Requests carry the session's access token; a 401 refreshes the
 * tokens once through /vendor/auth/refresh and retries, and signs out if the
 * refresh fails.
 *
 * Adapted from BRDRS-Organizer's services/api/client.ts.
 */
import { getSession, setSession } from "./session";
import { getWorkspace } from "./workspace";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";

export type ApiFieldError = {
  path: string; // dotted path in the request body; "" for errors about the whole body
  message: string;
};

export class ApiError extends Error {
  readonly status: number; // HTTP status, or 0 when the server couldn't be reached
  readonly fieldErrors: ApiFieldError[];
  readonly code?: string; // which refusal it is, for screens that react to one: "NOT_READY", "WRONG_CODE"
  readonly facts: Record<string, unknown>; // what goes with the code, such as the problems to fix

  constructor(message: string, status: number, fieldErrors: ApiFieldError[] = [], code?: string, facts: Record<string, unknown> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
    this.facts = facts;
  }
}

/** hasCode(error, "NOT_READY"): whether the server refused for this reason. */
export const hasCode = (error: unknown, ...codes: string[]): error is ApiError =>
  error instanceof ApiError && error.code !== undefined && codes.includes(error.code);

const NETWORK_MESSAGE = "We can't reach BRDRS right now. Check your connection and try again.";
const SESSION_ENDED_MESSAGE = "Your session has ended. Sign in again.";

/**
 * A message to show for a failed request: the server's own for 4xx errors,
 * which are written for people (the first field's when validation failed),
 * and `fallback` for anything else.
 */
export function errorMessage(error: unknown, fallback: string) {
  if (!(error instanceof ApiError)) return fallback;
  if (error.status === 0) return NETWORK_MESSAGE;
  if (error.status >= 500) return fallback;
  // A validation error's own message is just "Validation failed".
  return error.fieldErrors[0]?.message || error.message || fallback;
}

// Every /vendor call answers 403 with this until a generated password is replaced.
export const isPasswordChangeRequired = (error: unknown) =>
  error instanceof ApiError && error.status === 403 && error.message.startsWith("PASSWORD_CHANGE_REQUIRED");

type QueryValue = string | number | boolean | null | undefined;

export type RequestOptions = {
  query?: Record<string, QueryValue>;
  body?: unknown;
  auth?: boolean; // send the access token; default true, sign-in calls turn it off
  signal?: AbortSignal;
  vendorId?: string; // ask about this business instead of the one picked in the sidebar
  linkKey?: string; // the key in somebody's private link, for an application or a claim
};

function buildUrl(path: string, query?: RequestOptions["query"]) {
  const url = new URL(API_BASE_URL + path);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") url.searchParams.append(key, String(value));
  }
  return url;
}

function parseFieldError(entry: string): ApiFieldError {
  const separator = entry.indexOf(": ");
  if (separator === -1) return { path: "", message: entry.trim() };
  return { path: entry.slice(0, separator).trim(), message: entry.slice(separator + 2).trim() };
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function toApiError(response: Response) {
  const body = (await readBody(response)) as {
    message?: unknown;
    errors?: unknown;
    code?: unknown;
    facts?: unknown;
  } | null;
  const message = typeof body?.message === "string" ? body.message : response.statusText;
  const fieldErrors = Array.isArray(body?.errors)
    ? body.errors.filter((entry): entry is string => typeof entry === "string").map(parseFieldError)
    : [];
  const code = typeof body?.code === "string" ? body.code : undefined;
  const facts = body?.facts && typeof body.facts === "object" ? (body.facts as Record<string, unknown>) : {};
  return new ApiError(message, response.status, fieldErrors, code, facts);
}

async function send(method: string, path: string, options: RequestOptions, token: string | null) {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  // A user in several vendors picks one in the sidebar; without it the backend uses their first.
  const vendorId = options.vendorId ?? getWorkspace().vendorId;
  if (vendorId && /^\/(vendor|orders\/business)\//.test(path)) headers["x-vendor-id"] = vendorId;
  if (options.linkKey) headers["x-application-key"] = options.linkKey;
  try {
    return await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(NETWORK_MESSAGE, 0);
  }
}

// What /vendor/auth/login and /vendor/auth/refresh return in `data` (the fields we use).
export type AuthResponse = {
  user: { id: string; email: string; mustChangePassword: boolean };
  accessToken: string;
  refreshToken: string;
};

// One refresh at a time, however many requests got a 401 together.
let refreshing: Promise<string | null> | null = null;

// Swaps the refresh token for new tokens; null when that fails.
function refreshAccessToken(): Promise<string | null> {
  refreshing ??= (async () => {
    const session = getSession();
    if (!session) return null;
    try {
      const response = await send("POST", "/vendor/auth/refresh", { body: { refreshToken: session.refreshToken } }, null);
      if (!response.ok) return null;
      const body = (await readBody(response)) as { data?: AuthResponse } | null;
      if (!body?.data?.accessToken) return null;
      const { accessToken, refreshToken, user } = body.data;
      setSession({ ...session, accessToken, refreshToken, mustChangePassword: user.mustChangePassword });
      return accessToken;
    } catch {
      return null;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

// The successful response; throws ApiError for anything else.
async function authorized(method: string, path: string, options: RequestOptions = {}) {
  const token = (options.auth ?? true) ? (getSession()?.accessToken ?? null) : null;
  let response = await send(method, path, options, token);

  if (response.status === 401 && token) {
    const fresh = await refreshAccessToken();
    if (!fresh) {
      setSession(null);
      throw new ApiError(SESSION_ENDED_MESSAGE, 401);
    }
    response = await send(method, path, options, fresh);
  }

  if (!response.ok) throw await toApiError(response);
  return response;
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const response = await authorized(method, path, options);
  const body = (await readBody(response)) as { data?: T } | null;
  return body?.data as T;
}

type Options = Omit<RequestOptions, "body">;

// Each returns the envelope's `data`.
export const api = {
  get: <T>(path: string, options?: Options) => request<T>("GET", path, options),
  post: <T = undefined>(path: string, body?: unknown, options?: Options) =>
    request<T>("POST", path, { ...options, body }),
  put: <T = undefined>(path: string, body?: unknown, options?: Options) => request<T>("PUT", path, { ...options, body }),
  patch: <T = undefined>(path: string, body?: unknown, options?: Options) =>
    request<T>("PATCH", path, { ...options, body }),
  delete: <T = undefined>(path: string, options?: RequestOptions) => request<T>("DELETE", path, options),
  // A file such as a CSV export, which comes as it is rather than in the envelope.
  text: (path: string, options?: Options) => authorized("GET", path, options).then((r) => r.text()),
};
