// Where Venture keeps a person's location: only in this tab's
// sessionStorage (gone when the tab closes), never localStorage, the
// account or analytics. When the browser says location is off, the copies
// kept for this tab are dropped too, so an old position isn't reused.
// Pure helper (relative .ts imports only), so tests can load it.

import { NEARBY_LOCATION_STORAGE_KEY } from "./explore-map-utils.ts";
import { OUTING_START_POINT_KEY } from "./outings/draft-storage.ts";

type RemovableStorage = Pick<Storage, "removeItem">;

export const STORED_LOCATION_KEYS = [
  NEARBY_LOCATION_STORAGE_KEY,
  OUTING_START_POINT_KEY
] as const;

function tabStorage(): RemovableStorage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function forgetStoredLocation(
  storage: RemovableStorage | null = tabStorage()
): void {
  for (const key of STORED_LOCATION_KEYS) {
    try {
      storage?.removeItem(key);
    } catch {
      // Storage blocked: nothing was kept there either.
    }
  }
}

// GeolocationPositionError code 1 = the person or browser said no.
export function isLocationDenied(error: { code: number } | null | undefined): boolean {
  return error?.code === 1;
}
