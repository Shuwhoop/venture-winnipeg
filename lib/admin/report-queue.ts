// Plain-language helpers for the admin Reports page. Pure, no imports, so
// tests/report-queue.test.mjs loads it directly.

export type ReportTab = "todo" | "fixed" | "dismissed" | "all";

// The database keeps five statuses; the page shows three groups.
export const REPORT_TABS: { tab: ReportTab; label: string; statuses: string[] }[] = [
  { tab: "todo", label: "To check", statuses: ["open", "triaged", "investigating"] },
  { tab: "fixed", label: "Fixed", statuses: ["resolved"] },
  { tab: "dismissed", label: "Not a problem", statuses: ["rejected"] },
  { tab: "all", label: "All", statuses: [] }
];

// Old links used ?status=open etc.; map them onto the new tabs.
export function readReportTab(value: string | undefined): ReportTab {
  if (value === "fixed" || value === "resolved") return "fixed";
  if (value === "dismissed" || value === "rejected") return "dismissed";
  if (value === "all") return "all";
  return "todo";
}

const REASONS: Record<string, { label: string; check: string }> = {
  cancelled: {
    label: "Event cancelled",
    check: "Check the organiser's site. If it's cancelled, hide the event."
  },
  closed_business: {
    label: "Business closed",
    check: "Check the official site or call. If it's closed, hide the listing."
  },
  incorrect_hours: {
    label: "Wrong hours",
    check: "Check hours on the official site, then fix them in the hours sheet."
  },
  wrong_address: {
    label: "Wrong address",
    check: "Check the official site, then fix the address and map pin."
  },
  incorrect_price: {
    label: "Wrong price",
    check: "Check the menu or ticket page, then fix the price."
  },
  broken_link: {
    label: "Broken link",
    check: "Open the website and ticket links; replace any that fail."
  },
  accessibility: {
    label: "Accessibility info",
    check: "Check the venue's accessibility page or call, then update the details."
  },
  outdated_event: {
    label: "Event out of date",
    check: "Check the date and time on the organiser's site; hide it if it's over."
  },
  incorrect_details: {
    label: "Wrong details",
    check: "Compare the listing with the official source and fix what's wrong."
  }
};

export function reportReason(reason: string): { label: string; check: string } {
  return (
    REASONS[reason] ?? {
      label: reason.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase()),
      check: "Compare the listing with the official source and fix what's wrong."
    }
  );
}

export function timeAgo(iso: string, now: Date): string {
  const minutes = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60000));

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;

  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

// How many reports each listing has in the list, keyed "place:id".
export function countByListing(
  items: readonly { entityType: string; entityId: string }[]
): Map<string, number> {
  const counts = new Map<string, number>();

  for (const item of items) {
    const key = `${item.entityType}:${item.entityId}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return counts;
}
