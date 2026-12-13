import type { Metadata } from "next";
import Link from "next/link";

import {
  ACTIVITY_FILTERS,
  describeAction,
  describeChanges,
  normalizeActivityFilter
} from "@/lib/admin/activity-log";
import {
  ACTIVITY_PAGE_SIZE,
  getAdminActivity,
  type ActivityEntry
} from "@/lib/admin/activity-log-loader";
import { describeLoadError } from "@/lib/admin/load-error";
import { requireVentureAdmin } from "@/lib/auth/admin";

import { undoActivityEntry } from "./actions";
import styles from "./activity.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Activity | Venture Admin",
  description: "Private log of admin changes to Venture listings."
};

type SearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string | null {
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

function formatTime(value: string): string {
  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) return "Unknown time";

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Winnipeg",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

function ListingLine({ entry }: { entry: ActivityEntry }) {
  if (entry.entityType === "import_batch") {
    const value = entry.newValue as Record<string, unknown> | null;
    const filename = typeof value?.filename === "string" ? value.filename : "CSV file";
    const imported = typeof value?.importedRows === "number" ? value.importedRows : 0;
    const total = typeof value?.totalRows === "number" ? value.totalRows : 0;

    return (
      <div className={styles.listing}>
        {filename}: {imported} of {total} rows imported ·{" "}
        <Link href="/admin/import/history">Import history</Link>
      </div>
    );
  }

  if (entry.entityType !== "place" && entry.entityType !== "event") {
    return <div className={styles.meta}>{entry.entityType}</div>;
  }

  const kind = entry.entityType === "place" ? "Place" : "Event";

  return (
    <div className={styles.listing}>
      {kind}:{" "}
      {entry.listingName ? (
        <Link href={`/admin/listings/${entry.entityType}/${entry.entityId}?returnTo=${encodeURIComponent("/admin/activity")}`}>
          {entry.listingName}
        </Link>
      ) : (
        <span className={styles.meta}>no longer in Venture</span>
      )}
      {entry.listingStatus ? <span className={styles.meta}> · now {entry.listingStatus}</span> : null}
      {" · "}
      <Link
        className={styles.meta}
        href={`/admin/activity?listing=${entry.entityType}:${entry.entityId}`}
      >
        History
      </Link>
    </div>
  );
}

export default async function AdminActivityPage({
  searchParams
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireVentureAdmin();
  const params = await searchParams;
  const filter = normalizeActivityFilter(firstParam(params.show));
  const listing = firstParam(params.listing);
  const notice = firstParam(params.notice)?.slice(0, 200) ?? "";
  const returnParams = new URLSearchParams();
  if (filter !== "all") returnParams.set("show", filter);
  if (listing) returnParams.set("listing", listing);
  const returnTo = `/admin/activity${returnParams.size ? `?${returnParams}` : ""}`;

  let entries: ActivityEntry[] = [];
  let loadError = "";

  try {
    entries = await getAdminActivity({ filter, listing });
  } catch (error) {
    console.error("Admin activity log could not be loaded", error);
    loadError = describeLoadError(error);
  }

  const singleListing = Boolean(listing) && entries.length > 0 && entries.every(
    (entry) => `${entry.entityType}:${entry.entityId}` === listing
  );

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Activity</h1>
        <p>
          {singleListing
            ? `Every recorded change to ${entries[0].listingName ?? "this listing"}.`
            : `The latest ${ACTIVITY_PAGE_SIZE} admin changes, newest first.`}
        </p>
      </header>

      <nav className={styles.filters} aria-label="Show">
        {ACTIVITY_FILTERS.map(([value, label]) => (
          <Link
            key={value}
            href={value === "all" ? "/admin/activity" : `/admin/activity?show=${value}`}
            aria-current={!listing && filter === value ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>

      {notice ? (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      ) : null}

      {loadError ? (
        <p className={styles.notice} role="alert">
          The activity log did not load. {loadError}
        </p>
      ) : entries.length === 0 ? (
        <p className={styles.notice}>Nothing recorded here yet.</p>
      ) : (
        <ol className={styles.list}>
          {entries.map((entry) => {
            const changes = describeChanges(entry.previousValue, entry.newValue);
            const showChanges = entry.entityType !== "import_batch" && changes.lines.length > 0;

            return (
              <li key={entry.id} className={styles.entry}>
                <div className={styles.entryTop}>
                  <span className={styles.action}>{describeAction(entry.action)}</span>
                  <time className={styles.time} dateTime={entry.createdAt}>
                    {formatTime(entry.createdAt)}
                  </time>
                </div>
                <ListingLine entry={entry} />
                {showChanges ? (
                  <ul className={styles.changes}>
                    {changes.lines.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                    {changes.more > 0 ? <li>and {changes.more} more</li> : null}
                  </ul>
                ) : null}
                {entry.canUndo ? (
                  <form action={undoActivityEntry} className={styles.undo}>
                    <input type="hidden" name="entryId" value={entry.id} />
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <button type="submit">Undo</button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}
