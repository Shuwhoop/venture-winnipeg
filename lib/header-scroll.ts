// Decides whether the top header should hide while the page scrolls.
// Scrolling down hides it; scrolling up (even a little) brings it back.
// Near the top of the page it always shows.

export const HEADER_SHOW_ZONE = 64; // px from the top where it always shows
export const HEADER_SCROLL_NUDGE = 8; // ignore tiny jitters below this

export function nextHeaderHidden(
  wasHidden: boolean,
  lastY: number,
  y: number
): boolean {
  if (y <= HEADER_SHOW_ZONE) return false;
  const delta = y - lastY;
  if (delta > HEADER_SCROLL_NUDGE) return true;
  if (delta < -HEADER_SCROLL_NUDGE) return false;
  return wasHidden;
}
