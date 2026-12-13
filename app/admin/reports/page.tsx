import type {
  Metadata
} from "next";
import Link from "next/link";

import {
  ReportReviewActions
} from "@/components/admin/report-review-actions";
import { describeLoadError } from "@/lib/admin/load-error";
import {
  countByListing,
  readReportTab,
  REPORT_TABS,
  reportReason,
  timeAgo
} from "@/lib/admin/report-queue";
import {
  getReportItems,
  getReportStatusCounts
} from "@/lib/admin/trust-queues";
import {
  requireVentureAdmin
} from "@/lib/auth/admin";

import styles from "./reports.module.css";

export const dynamic =
  "force-dynamic";

export const metadata: Metadata = {
  title:
    "Reports | Venture Admin",
  description:
    "Corrections people flagged on Venture listings."
};

type PageProps = {
  searchParams: Promise<{
    status?: string | string[];
  }>;
};

const STATUS_WORDS: Record<string, string> = {
  open: "New",
  triaged: "New",
  investigating: "Checking",
  resolved: "Fixed",
  rejected: "Not a problem"
};

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Winnipeg",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}

export default async function ReportsPage({
  searchParams
}: PageProps) {
  await requireVentureAdmin();

  const raw = (await searchParams).status;
  const tab = readReportTab(Array.isArray(raw) ? raw[0] : raw);
  const current = REPORT_TABS.find((entry) => entry.tab === tab)!;
  const returnTo = `/admin/reports?status=${tab}`;
  const now = new Date();

  let items: Awaited<ReturnType<typeof getReportItems>> = [];
  let counts: Record<string, number> = {};
  let loadError: string | null = null;

  try {
    [items, counts] = await Promise.all([
      getReportItems(current.statuses, tab === "todo"),
      getReportStatusCounts()
    ]);
  } catch (error) {
    console.error("Reports could not be loaded", error);
    loadError = describeLoadError(error);
  }

  const tabCount = (statuses: string[]) =>
    statuses.length === 0
      ? Object.values(counts).reduce((total, count) => total + count, 0)
      : statuses.reduce((total, status) => total + (counts[status] ?? 0), 0);
  const perListing = countByListing(items);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Trust &amp; corrections</p>
        <h1>Reports</h1>
        <p>
          Things visitors say are wrong on a listing. Check the official source,
          fix the listing if they&rsquo;re right, then mark the report.
        </p>
      </header>

      <nav className={styles.tabs} aria-label="Report groups">
        {REPORT_TABS.map((entry) => (
          <Link
            key={entry.tab}
            href={`/admin/reports?status=${entry.tab}`}
            aria-current={entry.tab === tab ? "page" : undefined}
          >
            {entry.label}
            {loadError ? null : <span>{tabCount(entry.statuses)}</span>}
          </Link>
        ))}
      </nav>

      {loadError ? (
        <div className={styles.notice} role="alert">
          Reports could not be loaded. {loadError}
        </div>
      ) : items.length === 0 ? (
        <div className={styles.empty}>
          {tab === "todo"
            ? "Nothing to check. Every report has been handled. 🎉"
            : "No reports here yet."}
        </div>
      ) : (
        <>
          {tab === "todo" ? (
            <p className={styles.hint}>Oldest first, so nothing waits too long.</p>
          ) : null}
          <ul className={styles.list}>
            {items.map((item) => {
              const reason = reportReason(item.reason);
              const repeats = perListing.get(`${item.entityType}:${item.entityId}`) ?? 1;
              const editHref = `/admin/listings/${item.entityType}/${item.entityId}?returnTo=${encodeURIComponent(returnTo)}`;

              return (
                <li key={item.id} className={styles.card} data-status={item.status}>
                  <div className={styles.cardTop}>
                    <span className={styles.reason}>{reason.label}</span>
                    <span className={styles.status}>{STATUS_WORDS[item.status] ?? item.status}</span>
                    <time dateTime={item.createdAt} title={formatDate(item.createdAt)}>
                      {timeAgo(item.createdAt, now)}
                    </time>
                  </div>

                  <h2>
                    {item.listingSlug ? (
                      <Link href={`/listings/${item.listingSlug}`} target="_blank">
                        {item.listingName} ↗
                      </Link>
                    ) : (
                      item.listingName
                    )}
                    <small>{item.entityType === "event" ? "Event" : "Place"}</small>
                    {repeats > 1 ? (
                      <small className={styles.repeat}>{repeats} reports on this listing</small>
                    ) : null}
                  </h2>

                  <blockquote className={styles.quote}>
                    {item.details ? `“${item.details}”` : "No details given."}
                  </blockquote>

                  {item.sourceUrl ? (
                    <p className={styles.source}>
                      Their source:{" "}
                      <a href={item.sourceUrl} target="_blank" rel="noreferrer">
                        {item.sourceUrl}
                      </a>
                    </p>
                  ) : null}

                  {tab === "todo" || item.status === "investigating" ? (
                    <p className={styles.check}>
                      <strong>What to check:</strong> {reason.check}
                    </p>
                  ) : null}

                  {item.resolutionNotes && item.status !== "open" ? (
                    <p className={styles.note}>
                      <strong>Note:</strong> {item.resolutionNotes}
                      {item.resolvedAt ? ` · ${formatDate(item.resolvedAt)}` : ""}
                    </p>
                  ) : null}

                  <ReportReviewActions
                    reportId={item.id}
                    currentStatus={item.status}
                    currentNotes={item.resolutionNotes}
                    editHref={editHref}
                  />
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}
