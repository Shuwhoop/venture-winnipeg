"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { ProfileHeaderAvatar } from "@/components/profile/profile-header-avatar";
import {
  HEADER_SCROLL_NUDGE,
  HEADER_SHOW_ZONE,
  nextHeaderHidden
} from "@/lib/header-scroll";

// Top bar: profile menu on the left, Venture in the middle, search on the
// right. Slides away when scrolling down, comes back when scrolling up.
export function AppHeader() {
  const [hidden, setHidden] = useState(false);
  // Explore has its own search bar, so skip the icon there (no doubles).
  const onExplore = usePathname()?.startsWith("/explore") ?? false;

  useEffect(() => {
    // lastY only moves once a scroll counts, so slow scrolls still add up.
    let lastY = window.scrollY;
    let wasHidden = false;
    let frame = 0;

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const y = Math.max(0, window.scrollY);
        const next = nextHeaderHidden(wasHidden, lastY, y);
        if (Math.abs(y - lastY) > HEADER_SCROLL_NUDGE || y <= HEADER_SHOW_ZONE) {
          lastY = y;
        }
        if (next !== wasHidden) {
          wasHidden = next;
          setHidden(next);
        }
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header
      className="app-header"
      data-hidden={hidden ? "true" : undefined}
    >
      <div className="app-header-side">
        <ProfileHeaderAvatar />
      </div>

      <Link
        className="brand"
        href="/"
        aria-label="Venture by Boogie Bangers home"
      >
        <span className="brand-copy">
          <strong>Venture</strong>
        </span>
      </Link>

      <div className="app-header-side app-header-side-end">
        {onExplore ? null : (
          <Link
            className="app-header-search"
            href="/explore#explore-search"
            aria-label="Search"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4 4" />
            </svg>
          </Link>
        )}
      </div>
    </header>
  );
}
