import { getApiBaseUrl } from "@/lib/api-url";

export type StoredSession = { access_token: string; refresh_token?: string };

const refreshMarginMs = 5 * 60_000;

function tokenExpiry(token: string): number | null {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(window.atob(payload)) as { exp?: number };
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Keeps one login session (customer or admin) in browser storage and refreshes
 * it shortly before the access token expires, so people are not signed out
 * after an hour.
 */
export function createSessionStore(options: { key: string; event: string; persistent: boolean }) {
  const storage = () => (options.persistent ? window.localStorage : window.sessionStorage);

  function read(): StoredSession | null {
    try {
      const parsed = JSON.parse(storage().getItem(options.key) ?? "null") as StoredSession | null;
      return parsed && typeof parsed.access_token === "string" ? parsed : null;
    } catch {
      return null;
    }
  }

  const notify = () => window.dispatchEvent(new Event(options.event));

  function subscribe(onChange: () => void) {
    window.addEventListener("storage", onChange);
    window.addEventListener(options.event, onChange);
    return () => {
      window.removeEventListener("storage", onChange);
      window.removeEventListener(options.event, onChange);
    };
  }

  // An expired token counts as signed out until the keeper has refreshed it.
  function getToken() {
    const session = read();
    if (!session) return null;
    const expiry = tokenExpiry(session.access_token);
    return expiry !== null && expiry <= Date.now() ? null : session.access_token;
  }

  // True while a session is stored, even if its access token still needs refreshing.
  const hasSession = () => read() !== null;

  function setSession(session: StoredSession) {
    storage().setItem(options.key, JSON.stringify({ access_token: session.access_token, refresh_token: session.refresh_token }));
    notify();
  }

  function clear() {
    storage().removeItem(options.key);
    notify();
  }

  let refreshing: Promise<void> | null = null;

  async function refreshIfNeeded() {
    const session = read();
    if (!session?.refresh_token) return;
    const expiry = tokenExpiry(session.access_token);
    if (expiry !== null && expiry - Date.now() > refreshMarginMs) return;
    if (refreshing) return refreshing;
    refreshing = (async () => {
      try {
        const response = await fetch(`${getApiBaseUrl()}/api/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: session.refresh_token }),
        });
        if (response.ok) {
          const body = await response.json();
          if (body?.session?.access_token) setSession(body.session);
        } else if (response.status === 401 || response.status === 400) {
          clear();
        }
      } catch {
        // Offline or API down: keep the session and try again on the next tick.
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  }

  function startKeeper() {
    void refreshIfNeeded();
    const timer = window.setInterval(() => void refreshIfNeeded(), 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") void refreshIfNeeded(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }

  return { subscribe, getToken, hasSession, setSession, clear, startKeeper };
}
