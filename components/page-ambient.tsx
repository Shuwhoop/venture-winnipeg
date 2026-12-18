/* The warm, edgeless glow at the top of a page (Home and Saved).
   Put it first inside a `position: relative; isolation: isolate` page.
   Set --ambient-bleed on the page to a negative length when the page sits
   inside side padding, so the glow still reaches the screen edges.
   data-page-ambient turns off the app shell's own top wash on that page
   (app/styles/venture-motion.css), so the two never stack. */

import styles from "./page-ambient.module.css";

export function PageAmbient() {
  return <div className={styles.ambient} data-page-ambient="" aria-hidden="true" />;
}
