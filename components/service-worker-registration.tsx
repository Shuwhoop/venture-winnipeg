"use client";

import { useEffect } from "react";

function notifyWaitingWorker() {
  window.dispatchEvent(new CustomEvent("venture:sw-waiting"));
}

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return;
    }

    // The dev server reuses the same script URLs while their contents change,
    // so the worker's cache-first strategy would serve stale code and cause
    // hydration mismatches. Production builds use content-hashed file names,
    // so the worker only runs there. Remove any worker left from earlier
    // development sessions.
    if (process.env.NODE_ENV !== "production") {
      void navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(
            registrations.map((registration) => registration.unregister())
          )
        )
        .then(() =>
          "caches" in window ? window.caches.keys() : []
        )
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.startsWith("venture-app-"))
              .map((key) => window.caches.delete(key))
          )
        )
        .catch(() => undefined);

      return;
    }

    let refreshing = false;
    let updateInterval: number | null = null;

    const onControllerChange = () => {
      if (refreshing) {
        return;
      }

      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange
    );

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        if (registration.waiting) {
          notifyWaitingWorker();
        }

        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;

          if (!worker) {
            return;
          }

          worker.addEventListener("statechange", () => {
            if (
              worker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              notifyWaitingWorker();
            }
          });
        });

        updateInterval = window.setInterval(() => {
          void registration.update();
        }, 60 * 60 * 1000);
      })
      .catch(() => {
        // Registration failure should never block Venture's core web experience.
      });

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange
      );

      if (updateInterval !== null) {
        window.clearInterval(updateInterval);
      }
    };
  }, []);

  return null;
}
