/** Crisp arrow for "go" links and buttons (Lucide ArrowRight paths). It
    nudges 2px right when its link or button is hovered or pressed; styles
    live in `app/styles/venture-motion.css` (`.v-arrow`). */
export function ArrowIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      className="v-arrow"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}
