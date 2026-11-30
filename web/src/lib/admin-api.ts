import { getApiBaseUrl } from "@/lib/api-url";
import { createSessionStore, type StoredSession } from "@/lib/session-store";

// Admin sessions end when the tab closes, but are refreshed while it is open.
const adminSession = createSessionStore({ key: "logindustries-admin-session", event: "logindustries-admin-auth-change", persistent: false });

export const subscribeToAdminAuth = adminSession.subscribe;
export const getAdminToken = adminSession.getToken;
export const hasAdminSession = adminSession.hasSession;
export const startAdminSessionKeeper = adminSession.startKeeper;
export const clearAdminToken = adminSession.clear;

export function getServerAdminToken() {
  return null;
}

export function setAdminSession(session: StoredSession) {
  adminSession.setSession(session);
}

export async function adminRequest<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      ...(typeof FormData !== "undefined" && init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(result?.error || `Admin API failed (${response.status}).`);
  return result as T;
}