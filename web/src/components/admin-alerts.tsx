"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { adminRequest, getAdminToken, getServerAdminToken, subscribeToAdminAuth } from "@/lib/admin-api";

export type AdminAlertCounts = { pendingOrders: number; newEnquiries: number };

function beep() {
  try {
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.6);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.6);
  } catch {
    // Browsers block sound until the page has been clicked once.
  }
}

/** Polls the store summary so new orders and enquiries are noticed while the admin panel is open. */
export function useAdminAlerts(intervalMs = 30_000): AdminAlertCounts {
  const token = useSyncExternalStore(subscribeToAdminAuth, getAdminToken, getServerAdminToken);
  const [counts, setCounts] = useState<AdminAlertCounts>({ pendingOrders: 0, newEnquiries: 0 });
  const previous = useRef<number | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const originalTitle = document.title.replace(/^\(\d+\)\s*/, "");

    async function poll() {
      try {
        const summary = await adminRequest<{ pendingOrders?: number; newEnquiries?: number }>("/api/admin/summary", token!);
        if (!active) return;
        const pendingOrders = summary.pendingOrders ?? 0;
        if (previous.current !== null && pendingOrders > previous.current) beep();
        previous.current = pendingOrders;
        setCounts({ pendingOrders, newEnquiries: summary.newEnquiries ?? 0 });
        document.title = pendingOrders > 0 ? `(${pendingOrders}) ${originalTitle}` : originalTitle;
      } catch {
        // Keep the last known counts; the page itself shows load errors.
      }
    }

    void poll();
    const timer = window.setInterval(() => void poll(), intervalMs);
    return () => { active = false; window.clearInterval(timer); document.title = originalTitle; };
  }, [token, intervalMs]);

  return counts;
}
