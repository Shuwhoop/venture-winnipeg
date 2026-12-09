// Pure helpers for the admin Listings hub (/admin/listings).
// No server imports, so tests can load this file directly.

export type HubRecord = {
  key: string;
  entityType: "place" | "event";
  id: string;
  slug: string;
  name: string;
  category: string;
  status: string;
  neighbourhood: string | null;
  primarySourceUrl: string | null;
  issues: { code: string; label: string; severity: string }[];
  imageUrl: string | null;
  startAt: string | null;
  locationLabel: string | null;
};

export type HubTab = "drafts" | "fix" | "published" | "hidden" | "all";

export type HubCheckKey =
  | "photo"
  | "area"
  | "pin"
  | "source"
  | "hours"
  | "link"
  | "verified";

export type HubCheck = {
  key: HubCheckKey;
  label: string;
  done: boolean;
};

export const HUB_CHECK_LABELS: Record<HubCheckKey, string> = {
  photo: "Photo",
  area: "Area",
  pin: "Map pin",
  source: "Source",
  hours: "Hours",
  link: "Ticket link",
  verified: "Verified"
};

export type HubFilters = {
  tab: HubTab;
  search: string;
  type: "all" | "place" | "event";
  area: string;
  missing: "all" | HubCheckKey;
  dates: "upcoming" | "past" | "all";
};

export const DEFAULT_HUB_FILTERS: HubFilters = {
  tab: "drafts",
  search: "",
  type: "all",
  area: "all",
  missing: "all",
  dates: "upcoming"
};

function has(record: HubRecord, code: string): boolean {
  return record.issues.some((issue) => issue.code === code);
}

// Six checks per listing. Places need hours; events need a ticket link.
export function getHubChecks(record: HubRecord): HubCheck[] {
  const keys: HubCheckKey[] = [
    "photo",
    "area",
    "pin",
    "source",
    record.entityType === "place" ? "hours" : "link",
    "verified"
  ];

  const done: Record<HubCheckKey, boolean> = {
    photo: Boolean(record.imageUrl?.trim()),
    area: !has(record, "missing-neighbourhood"),
    pin: !has(record, "missing-coordinates"),
    source: !has(record, "missing-source"),
    hours: !has(record, "missing-hours") && !has(record, "invalid-hours"),
    link: !has(record, "missing-ticket-link"),
    verified: !has(record, "unverified")
  };

  return keys.map((key) => ({
    key,
    label: HUB_CHECK_LABELS[key],
    done: done[key]
  }));
}

export function isPastEvent(record: HubRecord): boolean {
  return (
    record.entityType === "event" &&
    (has(record, "past-event") || has(record, "expired-event"))
  );
}

export function matchesHubTab(record: HubRecord, tab: HubTab): boolean {
  switch (tab) {
    case "drafts":
      return record.status === "draft";
    case "published":
      return record.status === "published";
    case "hidden":
      return record.status === "archived";
    case "fix":
      return (
        record.status === "published" &&
        getHubChecks(record).some((check) => !check.done)
      );
    default:
      return true;
  }
}

export function matchesHubFilters(
  record: HubRecord,
  filters: HubFilters
): boolean {
  if (!matchesHubTab(record, filters.tab)) {
    return false;
  }

  if (filters.type !== "all" && record.entityType !== filters.type) {
    return false;
  }

  if (filters.area !== "all") {
    const area = record.neighbourhood?.trim() || "";
    if (filters.area === "none" ? area !== "" : area !== filters.area) {
      return false;
    }
  }

  if (filters.missing !== "all") {
    const check = getHubChecks(record).find(
      (current) => current.key === filters.missing
    );
    if (!check || check.done) {
      return false;
    }
  }

  if (record.entityType === "event" && filters.dates !== "all") {
    const past = isPastEvent(record);
    if (filters.dates === "upcoming" ? past : !past) {
      return false;
    }
  }

  const search = filters.search.trim().toLowerCase();
  if (search) {
    const haystack = [
      record.name,
      record.slug,
      record.category,
      record.neighbourhood ?? "",
      record.locationLabel ?? ""
    ]
      .join(" ")
      .toLowerCase();
    if (!search.split(/\s+/).every((word) => haystack.includes(word))) {
      return false;
    }
  }

  return true;
}

export function countHubTabs(
  records: HubRecord[]
): Record<HubTab, number> {
  const tabs: HubTab[] = ["drafts", "fix", "published", "hidden", "all"];
  return Object.fromEntries(
    tabs.map((tab) => [
      tab,
      records.filter((record) => matchesHubTab(record, tab)).length
    ])
  ) as Record<HubTab, number>;
}

// Drafts and events read best by date; everything else by name.
export function sortHubRecords(records: HubRecord[]): HubRecord[] {
  return [...records].sort((first, second) => {
    if (first.startAt && second.startAt) {
      return first.startAt.localeCompare(second.startAt);
    }
    if (first.startAt) return -1;
    if (second.startAt) return 1;
    return first.name.localeCompare(second.name);
  });
}

const WHEN_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Winnipeg",
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

export function formatHubWhen(record: HubRecord): string {
  if (record.entityType === "event" && record.startAt) {
    const date = new Date(record.startAt);
    if (Number.isFinite(date.getTime())) {
      return WHEN_FORMAT.format(date).replace(/\./g, "").replace(/\b(AM|PM)\b/, (m) => m.toLowerCase());
    }
  }
  const type = record.category.replace(/_/g, " ");
  return type.charAt(0).toUpperCase() + type.slice(1);
}
