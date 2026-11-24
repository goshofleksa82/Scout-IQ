export class ApiError extends Error {
  status: number;
  details: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}
export interface User {
  id: number;
  username: string;
  email: string;
  role: "viewer" | "admin";
  is_active: boolean;
}
let accessToken: string | null = null;
let sessionEpoch = 0;
let refreshEpoch = -1;
let refreshFlight: Promise<string | null> | null = null;
let suppressed = false;
const AUTH_ACTIONS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
];
function announce(name: string) {
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent(name));
}
export function getAccessToken() {
  return accessToken;
}
export function setAccessToken(token: string | null) {
  sessionEpoch++;
  accessToken = token;
  announce("scoutiq-token-updated");
}
export function sessionSuppressed() {
  try {
    return (
      suppressed ||
      (typeof sessionStorage !== "undefined" &&
        sessionStorage.getItem("scoutiq-logged-out") === "1")
    );
  } catch {
    return suppressed;
  }
}
export function forgetSession() {
  suppressed = true;
  setAccessToken(null);
  try {
    if (typeof sessionStorage !== "undefined")
      sessionStorage.setItem("scoutiq-logged-out", "1");
  } catch {
    /* Memory protection remains active. */
  }
  announce("scoutiq-session-expired");
}
export function allowSessionRestore() {
  suppressed = false;
  sessionEpoch++;
  try {
    if (typeof sessionStorage !== "undefined")
      sessionStorage.removeItem("scoutiq-logged-out");
  } catch {
    /* Storage is optional. */
  }
}
export async function withSessionLock<T>(
  callback: () => Promise<T>,
): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks)
    return await navigator.locks.request(
      "scoutiq-session",
      { mode: "exclusive" },
      callback,
    );
  return await callback();
}
export function refreshSession(): Promise<string | null> {
  if (sessionSuppressed()) return Promise.resolve(null);
  if (refreshFlight)
    return refreshEpoch === sessionEpoch
      ? refreshFlight
      : refreshFlight.catch(() => null).then(() => refreshSession());
  const expected = sessionEpoch;
  refreshEpoch = expected;
  refreshFlight = withSessionLock(async () => {
    if (expected !== sessionEpoch || sessionSuppressed()) return null;
    let response: Response;
    try {
      response = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "include",
      });
    } catch {
      throw new ApiError(
        "Your session could not be restored. Please try again.",
        0,
      );
    }
    if (expected !== sessionEpoch || sessionSuppressed()) return null;
    if (response.status === 401) {
      setAccessToken(null);
      announce("scoutiq-session-expired");
      return null;
    }
    if (!response.ok)
      throw new ApiError(
        "The session service is temporarily unavailable.",
        response.status,
      );
    const body = (await response.json()) as { access_token?: string } | null;
    if (expected !== sessionEpoch || sessionSuppressed()) return null;
    if (!body?.access_token || typeof body.access_token !== "string")
      throw new ApiError(
        "The session service returned an invalid response.",
        502,
      );
    accessToken = body.access_token;
    announce("scoutiq-token-updated");
    return accessToken;
  }).finally(() => {
    refreshFlight = null;
  });
  return refreshFlight;
}
export async function currentUser(): Promise<User> {
  const expected = sessionEpoch;
  const token = accessToken;
  if (!token || sessionSuppressed())
    throw new ApiError("Your session has ended. Please sign in again.", 401);
  const user = await api<User>("/auth/me", { skipAuthRefresh: true });
  if (expected !== sessionEpoch || token !== accessToken || sessionSuppressed())
    throw new ApiError("Your session has ended. Please sign in again.", 401);
  return user;
}
export async function loginSession(
  username: string,
  password: string,
): Promise<User> {
  allowSessionRestore();
  setAccessToken(null);
  const expected = sessionEpoch;
  const body = await withSessionLock(() =>
    api<{ access_token: string }>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
      skipAuthRefresh: true,
    }),
  );
  if (expected !== sessionEpoch || sessionSuppressed())
    throw new ApiError("Sign-in was interrupted. Please try again.", 401);
  if (typeof body?.access_token !== "string" || !body.access_token)
    throw new ApiError(
      "The session service returned an invalid response.",
      502,
    );
  setAccessToken(body.access_token);
  return currentUser();
}
export function safeReturnPath(value: string | null) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u001f]/.test(value) ||
    value.startsWith("/api")
  )
    return "/";
  try {
    return new URL(value, "https://scoutiq.invalid").origin ===
      "https://scoutiq.invalid"
      ? value
      : "/";
  } catch {
    return "/";
  }
}
export type ApiOptions = RequestInit & { skipAuthRefresh?: boolean };
export function queryString(
  values: Record<string, string | number | boolean | undefined | null>,
) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(values))
    if (value !== undefined && value !== null && value !== "")
      query.set(name, String(value));
  return query.size ? `?${query}` : "";
}
export async function api<T>(
  path: string,
  options: ApiOptions = {},
): Promise<T> {
  const { skipAuthRefresh, ...init } = options;
  const headers = new Headers(init.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError(
      "Unable to reach ScoutIQ. Check your connection and try again.",
      0,
    );
  }
  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !AUTH_ACTIONS.some((action) => path.startsWith(action)) &&
    !sessionSuppressed()
  ) {
    const refreshed = await refreshSession();
    if (refreshed) {
      await response.body?.cancel();
      return api<T>(path, { ...options, skipAuthRefresh: true });
    }
  }
  if (
    response.status === 401 &&
    !AUTH_ACTIONS.some((action) => path.startsWith(action))
  ) {
    setAccessToken(null);
    announce("scoutiq-session-expired");
  }
  if (response.status === 204) return undefined as T;
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError(
      "The data service returned an unreadable response. Please try again.",
      502,
    );
  }
  if (!response.ok) {
    const detail = (body as { detail?: unknown })?.detail;
    const message =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? detail
              .map(
                (item: { loc?: string[]; msg?: string }) =>
                  `${item.loc?.slice(1).join(" ") || "Request"}: ${item.msg || "invalid value"}`,
              )
              .join(". ")
          : "This request could not be completed.";
    throw new ApiError(message, response.status, body);
  }
  return body as T;
}
export interface Player {
  id: number;
  name: string;
  age: number;
  position: string;
  club: string;
  club_id?: number;
  goals: number;
  assists: number;
  minutes_played: number;
}
export interface PlayerPage {
  players: Player[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
}
