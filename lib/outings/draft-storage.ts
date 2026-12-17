// Keeps the outing builder's draft on this device.
//
// The draft lives in localStorage so a plan survives a reload. The "Near me"
// start point is kept apart, in sessionStorage, so the person's location is
// forgotten when the tab closes instead of staying on the device for good.

import {
  OUTING_DRAFT_KEY,
  parseStartPoint,
  withoutStartPoint,
  type OutingDraft
} from "./outing-draft.ts";

export const OUTING_START_POINT_KEY =
  "venture:outing-start-point:v1";

type KeyValueStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStorage(kind: "localStorage" | "sessionStorage"): KeyValueStorage | null {
  try {
    return typeof window === "undefined" ? null : window[kind];
  } catch {
    return null;
  }
}

/**
 * Saves the draft. Throws if localStorage refuses, like setItem does, so
 * callers can tell the person their browser blocked it.
 */
export function writeOutingDraft(
  draft: OutingDraft,
  local: KeyValueStorage | null = browserStorage("localStorage"),
  session: KeyValueStorage | null = browserStorage("sessionStorage")
): void {
  if (!local) {
    throw new Error("Site storage is unavailable.");
  }

  local.setItem(OUTING_DRAFT_KEY, JSON.stringify(withoutStartPoint(draft)));

  try {
    if (draft.startPoint) {
      session?.setItem(OUTING_START_POINT_KEY, JSON.stringify(draft.startPoint));
    } else {
      session?.removeItem(OUTING_START_POINT_KEY);
    }
  } catch {
    // Without session storage the plan just isn't timed from "Near me".
  }
}

/**
 * The stored draft as JSON text, with this tab's start point added back.
 * Returns null when there is no draft.
 */
export function readOutingDraftJson(
  local: KeyValueStorage | null = browserStorage("localStorage"),
  session: KeyValueStorage | null = browserStorage("sessionStorage")
): string | null {
  const stored = local?.getItem(OUTING_DRAFT_KEY) ?? null;

  if (!stored) {
    return null;
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(stored);
  } catch {
    return stored;
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return stored;
  }

  let startPoint = null;

  try {
    const raw = session?.getItem(OUTING_START_POINT_KEY);
    startPoint = raw ? parseStartPoint(JSON.parse(raw)) : null;
  } catch {
    startPoint = null;
  }

  return JSON.stringify({ ...parsed, startPoint });
}
