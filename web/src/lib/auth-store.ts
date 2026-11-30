import { createSessionStore, type StoredSession } from "@/lib/session-store";

// Customers stay signed in across visits; the token is refreshed automatically.
const customerSession = createSessionStore({ key: "logindustries-customer-session", event: "logindustries-customer-auth-change", persistent: true });

export const subscribeToCustomerAuth = customerSession.subscribe;
export const getCustomerToken = customerSession.getToken;
export const startCustomerSessionKeeper = customerSession.startKeeper;
export const clearCustomerToken = customerSession.clear;

export function getServerCustomerToken() {
  return null;
}

export function setCustomerSession(session: StoredSession) {
  customerSession.setSession(session);
}
