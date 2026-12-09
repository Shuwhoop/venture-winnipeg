"use client";

import {
  useEffect,
  useRef
} from "react";

import {
  usePathname
} from "next/navigation";

// Opening a new screen should always start at its top. Next.js usually
// does this, but when the old screen was scrolled further than the new
// one is tall (or the new one first shows its loading skeleton) the
// browser can leave it part-way down. Back and Forward are left alone so
// the browser can put you back where you were.
export function RouteScrollReset() {
  const pathname = usePathname();
  const previousPathRef = useRef(pathname);
  const fromHistoryRef = useRef(false);

  useEffect(() => {
    function handlePopState() {
      fromHistoryRef.current = true;
    }

    window.addEventListener(
      "popstate",
      handlePopState
    );

    return () =>
      window.removeEventListener(
        "popstate",
        handlePopState
      );
  }, []);

  useEffect(() => {
    if (
      previousPathRef.current ===
      pathname
    ) {
      return;
    }

    previousPathRef.current = pathname;

    const fromHistory =
      fromHistoryRef.current;

    fromHistoryRef.current = false;

    if (
      fromHistory ||
      window.location.hash
    ) {
      return;
    }

    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant"
    });
  }, [pathname]);

  return null;
}
