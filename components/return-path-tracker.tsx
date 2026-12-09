"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

import { RETURN_PATH_KEY, isUsableReturnPath } from "@/lib/return-path";

// Remembers the page you're on (with its filters) so leaving the outing
// builder can bring you back to it instead of always going Home.
export function ReturnPathTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    const path = `${window.location.pathname}${window.location.search}`;

    if (!isUsableReturnPath(path)) return;

    try {
      window.sessionStorage.setItem(RETURN_PATH_KEY, path);
    } catch {
      // Storage blocked: closing the builder just goes Home.
    }
  }, [pathname, search]);

  return null;
}
