// The Explore map's results sheet has three heights. Dragging the header
// up or down moves one step; a tap (or Enter) steps up and wraps to peek.
export type MapSheetHeight = "peek" | "half" | "full";

const ORDER: MapSheetHeight[] = ["peek", "half", "full"];

// Finger travel (px) that counts as a drag rather than a tap.
export const SHEET_TAP_SLOP_PX = 8;
// Finger travel (px) needed to change height.
export const SHEET_DRAG_STEP_PX = 36;

export function nextSheetHeight(
  current: MapSheetHeight,
  dragDeltaY: number
): MapSheetHeight {
  const index = ORDER.indexOf(current);
  const distance = Math.abs(dragDeltaY);

  if (distance <= SHEET_TAP_SLOP_PX) {
    return ORDER[(index + 1) % ORDER.length];
  }

  if (distance < SHEET_DRAG_STEP_PX) {
    return current;
  }

  // Screen y grows downward: a negative delta is a drag up.
  const step = dragDeltaY < 0 ? 1 : -1;
  const nextIndex = Math.min(
    ORDER.length - 1,
    Math.max(0, index + step)
  );

  return ORDER[nextIndex];
}
