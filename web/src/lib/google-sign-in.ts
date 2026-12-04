import { getApiBaseUrl } from "@/lib/api-url";
import { setCustomerSession } from "@/lib/auth-store";

const pendingKey = "logindustries-google-sign-in";

export async function startGoogleSignIn() {
  const response = await fetch(`${getApiBaseUrl()}/api/auth/google`);
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.url) throw new Error(result?.error || "Could not start Google sign-in.");
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  window.sessionStorage.setItem(pendingKey, next);
  window.location.assign(result.url);
}

/**
 * Reads the result Google sign-in leaves in the address bar. Tokens are accepted
 * only if this tab started the sign-in, so a crafted link cannot sign someone in.
 */
export function finishGoogleSignIn(): { error?: string; next?: string } | null {
  const next = window.sessionStorage.getItem(pendingKey);
  if (next === null) return null;
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(window.location.search);
  const accessToken = hash.get("access_token");
  const failed = hash.get("error") || query.get("error");
  if (!accessToken && !failed) return null;
  window.sessionStorage.removeItem(pendingKey);
  window.history.replaceState(null, "", window.location.pathname);
  if (!accessToken) return { error: "Google sign-in was not completed. Please try again." };
  setCustomerSession({ access_token: accessToken, refresh_token: hash.get("refresh_token") ?? undefined });
  return { next: next.startsWith("/") && !next.startsWith("//") ? next : undefined };
}
