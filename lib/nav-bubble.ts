// Bottom bar "bubble": which tab sits under the finger while dragging.
// Each tab is its [left, right] edges on screen. A finger past either end
// picks the nearest tab, so sliding off the bar still lands somewhere.

export const NAV_DRAG_START = 6; // px of sideways movement before a press counts as a drag

export function navIndexAt(
  x: number,
  tabs: ReadonlyArray<readonly [number, number]>
): number {
  if (tabs.length === 0) return -1;
  let best = 0;
  let bestDistance = Infinity;
  tabs.forEach(([left, right], index) => {
    const distance = x < left ? left - x : x > right ? x - right : 0;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  });
  return best;
}
