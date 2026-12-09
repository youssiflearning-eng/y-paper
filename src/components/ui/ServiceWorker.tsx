"use client";
import { useEffect } from "react";

/**
 * y-Paper has no offline support. This clears the offline shell that older
 * versions installed: it unregisters the worker and deletes its caches.
 * The retired /sw.js self-removes; this only tidies registrations that exist.
 */
export function ServiceWorker() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.getRegistrations().then(registrations =>
      registrations.forEach(registration => void registration.unregister()),
    ).catch(() => undefined);
    if ("caches" in window) {
      void caches.keys().then(keys => keys.filter(key => key.startsWith("y-paper-")).forEach(key => void caches.delete(key))).catch(() => undefined);
    }
  }, []);
  return null;
}
