"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

import styles from "./page.module.css";

function subscribeToOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

export function OfflineStatus() {
  // The server can't know, so it renders "offline"; the browser's real
  // state takes over once the page loads.
  const online = useSyncExternalStore(subscribeToOnline, () => window.navigator.onLine, () => false);

  return (
    <div className={styles.status} role="status">
      <span className={online ? styles.online : styles.offline} aria-hidden="true" />
      <strong>{online ? "You are connected again" : "Still offline"}</strong>
      <small>
        {online
          ? "Live discovery and route building are available."
          : "Venture will reconnect automatically when your signal returns."}
      </small>
      {online ? (
        <Link className={styles.homeLink} href="/">Return home</Link>
      ) : null}
    </div>
  );
}
