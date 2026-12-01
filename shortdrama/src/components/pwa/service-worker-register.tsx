"use client";

import { useEffect } from "react";

/** Registers /sw.js in production builds (offline page + static asset cache). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Not critical: the app works without a service worker.
    });
  }, []);
  return null;
}
