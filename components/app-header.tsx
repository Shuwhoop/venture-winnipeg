"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  HEADER_SCROLL_NUDGE,
  HEADER_SHOW_ZONE,
  nextHeaderHidden
} from "@/lib/header-scroll";

const TOP_FADE_START = 4; // px scrolled before the top fade appears

// Top bar: just the Venture name (Prince, Dec 2026: no buttons up here;
// search lives on the pages, Profile in the bottom bar). Slides away when
// scrolling down, comes back when scrolling up.
export function AppHeader() {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    // lastY only moves once a scroll counts, so slow scrolls still add up.
    let lastY = window.scrollY;
    let wasHidden = false;
    let wasScrolled = false;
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
        const isScrolled = y > TOP_FADE_START;
        if (isScrolled !== wasScrolled) {
          wasScrolled = isScrolled;
          setScrolled(isScrolled);
        }
        if (next !== wasHidden) {
          wasHidden = next;
          setHidden(next);
        }
      });
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      {/* Warm glow at the very top, and once the page scrolls, content
          fades away under it instead of cutting off (after the Tims app). */}
      <div
        className="top-fade"
        aria-hidden="true"
        data-scrolled={scrolled ? "true" : undefined}
      />
      <header
        className="app-header"
        data-hidden={hidden ? "true" : undefined}
      >
        <Link
          className="brand"
          href="/"
          aria-label="Venture home"
        >
          <span className="brand-mark" aria-hidden="true">
            <span>V</span>
            <i />
          </span>

          <span className="brand-wordmark">
            venture<i aria-hidden="true">.</i>
          </span>
        </Link>
      </header>
    </>
  );
}
