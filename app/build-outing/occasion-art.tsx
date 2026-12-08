import type { ReactNode } from "react";

import type { OccasionId } from "./builder-model";
import styles from "./builder.module.css";

/** Small looping illustrations for the occasion tiles (still when reduced motion is on). */
export function OccasionArt({ id }: { id: OccasionId }) {
  return (
    <svg className={styles.art} viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      {ART[id]}
    </svg>
  );
}

const ART: Record<OccasionId, ReactNode> = {
  "just-me": (
    <>
      <path className={styles.steam} d="M19 19c-2.5-3 2.5-5 0-9" fill="none" stroke="#b08968" strokeWidth="2.5" strokeLinecap="round" />
      <path className={`${styles.steam} ${styles.delay2}`} d="M25 19c-2.5-3 2.5-5 0-9" fill="none" stroke="#b08968" strokeWidth="2.5" strokeLinecap="round" />
      <path className={`${styles.steam} ${styles.delay3}`} d="M31 19c-2.5-3 2.5-5 0-9" fill="none" stroke="#b08968" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="25" cy="47" rx="18" ry="3.5" fill="#e9d5b8" />
      <path d="M37 28h3a6 6 0 0 1 0 12h-3" fill="none" stroke="#854d0e" strokeWidth="3.5" />
      <path d="M12 24h26v12a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10z" fill="#be185d" />
      <ellipse cx="25" cy="24" rx="13" ry="3.5" fill="#f5deb3" />
      <path d="M17 31c3 2 13 2 16 0" fill="none" stroke="#f9a8d4" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  date: (
    <>
      <path d="M40 20s-8-4.6-8-10a4 4 0 0 1 8-1.4 4 4 0 0 1 8 1.4c0 5.4-8 10-8 10z" fill="#f9a8d4" />
      <path className={styles.beat} d="M24 48S6 37 6 24a9 9 0 0 1 18-3.5A9 9 0 0 1 42 24c0 13-18 24-18 24z" fill="#be185d" />
      <path d="M14 24a5 5 0 0 1 5-5" fill="none" stroke="#fce7f0" strokeWidth="2.5" strokeLinecap="round" />
      <path className={styles.twinkle} d="M47 30l1.5 3.5L52 35l-3.5 1.5L47 40l-1.5-3.5L42 35l3.5-1.5z" fill="#f59e0b" />
    </>
  ),
  friends: (
    <>
      <g className={styles.clinkLeft}>
        <path d="M10 16h16l-2.5 17a5.5 5.5 0 0 1-11 0z" fill="#fbbf24" />
        <path d="M10 16h16l-.8 5H10.8z" fill="#fffbeb" />
        <path d="M18 38v8M12 46h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <g className={styles.clinkRight}>
        <path d="M30 16h16l-2.5 17a5.5 5.5 0 0 1-11 0z" fill="#f9a8d4" />
        <path d="M30 16h16l-.8 5H30.8z" fill="#fff1f7" />
        <path d="M38 38v8M32 46h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <path className={styles.twinkle} d="M28 3l1.8 4.2L34 9l-4.2 1.8L28 15l-1.8-4.2L22 9l4.2-1.8z" fill="#f59e0b" />
    </>
  ),
  family: (
    <>
      <circle className={styles.steam} cx="40" cy="9" r="3" fill="#d6ccc1" />
      <circle className={`${styles.steam} ${styles.delay2}`} cx="43" cy="5" r="2.2" fill="#d6ccc1" />
      <rect x="36" y="12" width="6" height="10" fill="#854d0e" />
      <rect x="11" y="26" width="34" height="22" rx="2" fill="#fdf1dc" stroke="currentColor" strokeWidth="2" />
      <path d="M6 28L28 10l22 18z" fill="#be185d" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <rect x="24" y="34" width="8" height="14" rx="1.5" fill="#854d0e" />
      <rect className={styles.glow} x="14" y="32" width="7" height="7" rx="1.5" fill="#fbbf24" />
      <rect className={styles.glow} x="35" y="32" width="7" height="7" rx="1.5" fill="#fbbf24" />
    </>
  ),
  celebration: (
    <>
      <path d="M8 50l10-26 16 16z" fill="#f59e0b" />
      <path d="M12 40l4 4M15 32l9 9" stroke="#be185d" strokeWidth="3" strokeLinecap="round" />
      <rect className={styles.confetti} x="30" y="10" width="5" height="9" rx="1.5" fill="#be185d" />
      <circle className={`${styles.confetti} ${styles.delay2}`} cx="44" cy="20" r="3" fill="currentColor" />
      <rect className={`${styles.confetti} ${styles.delay3}`} x="40" y="32" width="9" height="4" rx="1.5" fill="#f59e0b" />
      <circle className={styles.confetti} cx="24" cy="12" r="2.5" fill="#f9a8d4" />
      <path className={styles.twinkle} d="M47 6l1.5 3.5L52 11l-3.5 1.5L47 16l-1.5-3.5L42 11l3.5-1.5z" fill="#be185d" />
    </>
  ),
  "night-out": (
    <>
      <path d="M30 6a20 20 0 1 0 20 26A16 16 0 0 1 30 6z" fill="#fbbf24" />
      <path className={styles.twinkle} d="M44 8l1.3 3L48 12l-2.7 1.2L44 16l-1.3-2.8L40 12l2.7-1z" fill="currentColor" />
      <circle className={`${styles.twinkle} ${styles.delay2}`} cx="50" cy="22" r="1.8" fill="currentColor" />
      <g className={styles.bob}>
        <path d="M20 44V30l12-3v14" fill="none" stroke="#be185d" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="17" cy="44" r="4" fill="#be185d" />
        <circle cx="29" cy="41" r="4" fill="#be185d" />
      </g>
    </>
  )
};
