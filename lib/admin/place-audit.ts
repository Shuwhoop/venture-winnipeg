// Pure rules for auditing published places before the beta.
// No runtime imports, so both the Node test runner and scripts/audit-places.mjs
// can load this file directly.

export type AuditPlace = {
  id: string;
  slug: string;
  name: string;
  place_type: string;
  status: string;
  verification_status: string;
  address_line1: string | null;
  neighbourhood: string | null;
  latitude: number | null;
  longitude: number | null;
  official_website: string | null;
  open_status: string | null;
  weekly_hours: unknown;
};

export type AuditAction = "unpublish" | "merge" | "fix" | "review";

export type AuditFinding = {
  place: AuditPlace;
  action: AuditAction;
  reasons: string[];
  distanceKm: number | null;
  duplicateOf: string | null;
};

// Rough centre of Downtown and the Exchange District (near Portage & Main).
export const BETA_CENTRE = { latitude: 49.8975, longitude: -97.1385 };

// Downtown plus the Exchange, The Forks and the near edges of Osborne and
// St. Boniface all sit within roughly 2.5 km of the centre.
export const BETA_RADIUS_KM = 2.5;

const ACTION_RANK: Record<AuditAction, number> = {
  unpublish: 0,
  merge: 1,
  fix: 2,
  review: 3
};

const GENERIC_NAMES = new Set([
  "restaurant",
  "restaurant and bar",
  "bar",
  "cafe",
  "coffee",
  "coffee shop",
  "pizza",
  "food",
  "bakery",
  "pub",
  "diner",
  "grill",
  "kitchen"
]);

const NAME_NOISE = new Set([
  "the",
  "restaurant",
  "restaurants",
  "and",
  "bar",
  "bars",
  "cafe",
  "co",
  "inc",
  "ltd",
  "winnipeg",
  "wpg",
  "canada",
  "at",
  "forks"
]);

export function normalizeName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Name with filler words removed, used to spot the same business twice. */
export function nameKey(name: string): string {
  return normalizeName(name)
    .split(" ")
    .filter((word) => word && !NAME_NOISE.has(word))
    .join(" ");
}

export function normalizeAddress(address: string | null): string {
  return normalizeName(address ?? "")
    .replace(/\b(street|st)\b/g, "st")
    .replace(/\b(avenue|ave)\b/g, "ave")
    .replace(/\b(road|rd)\b/g, "rd")
    .replace(/\b(place|pl)\b/g, "pl")
    .replace(/\b(unit|suite|#)\s*\w+\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function distanceKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) *
      Math.cos(toRadians(b.latitude)) *
      Math.sin(dLon / 2) ** 2;

  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export function isJunkName(name: string): boolean {
  const normalized = normalizeName(name);

  if (!normalized || !/[a-z]/.test(normalized)) {
    return true;
  }

  if (GENERIC_NAMES.has(normalized)) {
    return true;
  }

  // Run-together names like "Pizzahotlinestonefired" usually come from
  // scraped data rather than the business's real name.
  const trimmed = name.trim();
  return !/\s/.test(trimmed) && trimmed.length >= 18;
}

export function hasStreetAddress(address: string | null): boolean {
  const value = (address ?? "").trim();
  return /\d/.test(value) && !/^winnipeg\b/i.test(value);
}

function hasHours(value: unknown): boolean {
  return Boolean(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.keys(value as Record<string, unknown>).length > 0
  );
}

function sharedWords(a: string, b: string): number {
  const left = new Set(a.split(" ").filter(Boolean));
  const right = new Set(b.split(" ").filter(Boolean));

  if (left.size === 0 || right.size === 0) {
    return 0;
  }

  let shared = 0;
  for (const word of left) {
    if (right.has(word)) shared += 1;
  }

  return shared / Math.min(left.size, right.size);
}

/**
 * Finds likely duplicates: same name key, or the same street address with
 * mostly the same words in the name. The first place in each group (by
 * verification, then name) is treated as the one to keep.
 */
export type DuplicatePlace = Pick<
  AuditPlace,
  "id" | "name" | "verification_status" | "address_line1" | "latitude" | "longitude"
>;

export function findDuplicates<T extends DuplicatePlace>(
  places: readonly T[]
): Map<string, T> {
  const duplicateOf = new Map<string, T>();
  const verificationRank = (place: DuplicatePlace) =>
    place.verification_status === "unverified" ? 1 : 0;
  const ordered = [...places].sort(
    (a, b) =>
      verificationRank(a) - verificationRank(b) ||
      a.name.length - b.name.length ||
      a.name.localeCompare(b.name)
  );

  for (let i = 0; i < ordered.length; i += 1) {
    const keeper = ordered[i];

    if (duplicateOf.has(keeper.id)) continue;

    const keeperKey = nameKey(keeper.name);
    const keeperAddress = normalizeAddress(keeper.address_line1);

    for (let j = i + 1; j < ordered.length; j += 1) {
      const other = ordered[j];

      if (duplicateOf.has(other.id)) continue;

      const otherKey = nameKey(other.name);
      const sameName = keeperKey !== "" && keeperKey === otherKey;
      const sameAddress =
        keeperAddress !== "" && keeperAddress === normalizeAddress(other.address_line1);
      const apartKm =
        keeper.latitude !== null &&
        keeper.longitude !== null &&
        other.latitude !== null &&
        other.longitude !== null
          ? distanceKm(
              { latitude: keeper.latitude, longitude: keeper.longitude },
              { latitude: other.latitude, longitude: other.longitude }
            )
          : null;
      const nearbySameName = sameName && apartKm !== null && apartKm < 0.3;
      // "Smoke'n Bobs" vs "Smoke'n Bob's Hotdogs": one name contains the
      // other and they're on the same block, even if addresses are typed differently.
      const containedName =
        Math.min(keeperKey.split(" ").length, otherKey.split(" ").length) >= 2 &&
        sharedWords(keeperKey, otherKey) === 1 &&
        apartKm !== null &&
        apartKm < 0.15;

      if (
        (sameName && (sameAddress || nearbySameName)) ||
        (sameAddress && sharedWords(keeperKey, otherKey) >= 0.6) ||
        containedName
      ) {
        duplicateOf.set(other.id, keeper);
      }
    }
  }

  return duplicateOf;
}

/**
 * The same matches as findDuplicates, as groups: the keeper first, then the
 * places that look like copies of it.
 */
export function groupDuplicates<T extends DuplicatePlace>(
  places: readonly T[]
): T[][] {
  const groups = new Map<string, T[]>();

  for (const [id, keeper] of findDuplicates(places)) {
    const copy = places.find((place) => place.id === id);

    if (copy) {
      groups.set(keeper.id, [...(groups.get(keeper.id) ?? [keeper]), copy]);
    }
  }

  return [...groups.values()].sort((a, b) => a[0].name.localeCompare(b[0].name));
}

/** Audits published places only; drafts aren't visible to anyone yet. */
export function auditPlaces(places: readonly AuditPlace[]): AuditFinding[] {
  const published = places.filter((place) => place.status === "published");
  const duplicates = findDuplicates(published);
  const findings: AuditFinding[] = [];

  for (const place of published) {
    const reasons: string[] = [];
    let action: AuditAction | null = null;
    const raise = (next: AuditAction) => {
      if (action === null || ACTION_RANK[next] < ACTION_RANK[action]) {
        action = next;
      }
    };

    const hasCoordinates = place.latitude !== null && place.longitude !== null;
    const distance = hasCoordinates
      ? distanceKm(BETA_CENTRE, { latitude: place.latitude as number, longitude: place.longitude as number })
      : null;

    if (place.open_status === "permanently_closed") {
      reasons.push("Marked permanently closed but still published");
      raise("unpublish");
    }

    const keeper = duplicates.get(place.id);
    if (keeper) {
      reasons.push(`Looks like a duplicate of "${keeper.name}" (${keeper.address_line1 ?? "no address"})`);
      raise("merge");
    }

    if (isJunkName(place.name)) {
      reasons.push("Name looks generic or scraped, not the business's real name");
      raise("fix");
    }

    if (!hasStreetAddress(place.address_line1)) {
      reasons.push("No street address");
      raise("fix");
    }

    if (!hasCoordinates) {
      reasons.push("No map location");
      raise("fix");
    } else if (distance !== null && distance > BETA_RADIUS_KM) {
      reasons.push(`Outside the Downtown/Exchange beta area (${distance.toFixed(1)} km from Portage & Main)`);
      raise("unpublish");
    }

    if (!place.neighbourhood) {
      reasons.push("No neighbourhood");
      raise("review");
    }

    if (place.open_status === "temporarily_closed") {
      reasons.push("Marked temporarily closed");
      raise("review");
    }

    if (!hasHours(place.weekly_hours)) {
      reasons.push("No opening hours, so outings can't check it's open");
      raise("review");
    }

    if (place.verification_status === "unverified") {
      reasons.push("Published without review");
      raise("review");
    }

    if (action !== null) {
      findings.push({
        place,
        action,
        reasons,
        distanceKm: distance,
        duplicateOf: keeper ? keeper.id : null
      });
    }
  }

  return findings.sort(
    (a, b) =>
      ACTION_RANK[a.action] - ACTION_RANK[b.action] ||
      a.place.name.localeCompare(b.place.name)
  );
}
