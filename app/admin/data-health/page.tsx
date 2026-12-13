import type { Metadata } from "next";
import Link from "next/link";

import {
  DATA_HEALTH_ISSUES,
  getDataHealthReport,
  type DataHealthEntityType,
  type DataHealthIssueCode
} from "@/lib/admin/data-health";
import { requireVentureAdmin } from "@/lib/auth/admin";
import HideListingButton from "../listings/hide-listing-button";
import FilterForm from "./filter-form";

import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Data Health | Venture Admin",
  description:
    "Private Venture dashboard for listing quality, freshness, and outing eligibility."
};

type SearchParams = Record<
  string,
  string | string[] | undefined
>;

type PageProps = {
  searchParams: Promise<SearchParams>;
};

function firstValue(
  value: string | string[] | undefined
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function formatDate(value: string | null): string {
  if (!value) {
    return "Never";
  }

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return "Invalid date";
  }

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Winnipeg",
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(date);
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function formatIssueLabel(code: DataHealthIssueCode): string {
  return code
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default async function DataHealthPage({
  searchParams
}: PageProps) {
  await requireVentureAdmin();

  const params = await searchParams;
  const rawType = firstValue(params.type);
  const rawIssue = firstValue(params.issue);
  const rawStatus = firstValue(params.status);
  const rawSearch = firstValue(params.search);
  const serious = firstValue(params.serious) === "1";

  const entityType: "all" | DataHealthEntityType =
    rawType === "place" || rawType === "event" ? rawType : "all";

  const issue: "all" | DataHealthIssueCode =
    DATA_HEALTH_ISSUES.includes(rawIssue as DataHealthIssueCode)
      ? (rawIssue as DataHealthIssueCode)
      : "all";

  const status =
    rawStatus === "published" ||
    rawStatus === "draft" ||
    rawStatus === "closed" ||
    rawStatus === "expired" ||
    rawStatus === "hidden"
      ? rawStatus
      : "all";

  const report = await getDataHealthReport({
    entityType,
    issue,
    status,
    search: rawSearch,
    serious,
    limit: 300
  });

  const { metrics } = report;

  const returnParams =
    new URLSearchParams();

  if (entityType !== "all") {
    returnParams.set("type", entityType);
  }

  if (issue !== "all") {
    returnParams.set("issue", issue);
  }

  if (status !== "all") {
    returnParams.set("status", status);
  }

  if (report.appliedFilter.search) {
    returnParams.set(
      "search",
      report.appliedFilter.search
    );
  }

  if (serious) {
    returnParams.set("serious", "1");
  }

  const statusLabels: Record<string, string> = {
    published: "Published",
    draft: "Draft",
    closed: "Closed places",
    expired: "Expired or past",
    hidden: "Hidden"
  };

  const activeFilters: { key: string; label: string }[] = [
    ...(report.appliedFilter.search
      ? [{ key: "search", label: `“${report.appliedFilter.search}”` }]
      : []),
    ...(entityType !== "all"
      ? [{ key: "type", label: entityType === "place" ? "Places" : "Events" }]
      : []),
    ...(status !== "all" ? [{ key: "status", label: statusLabels[status] }] : []),
    ...(issue !== "all" ? [{ key: "issue", label: formatIssueLabel(issue) }] : []),
    ...(serious ? [{ key: "serious", label: "Serious problems only" }] : [])
  ];

  const withoutFilter = (key: string): string => {
    const next = new URLSearchParams(returnParams);
    next.delete(key);
    return `/admin/data-health${next.size > 0 ? `?${next.toString()}` : ""}#repair-queue`;
  };

  const returnTo =
    `/admin/data-health${
      returnParams.size > 0
        ? `?${returnParams.toString()}`
        : ""
    }`;

  const publishedTotal = metrics.publishedPlaces + metrics.publishedEvents;
  const readyShare =
    publishedTotal > 0
      ? Math.round((metrics.outingEligible / publishedTotal) * 100)
      : 0;

  const fixList: { code: DataHealthIssueCode; label: string; count: number }[] = [
    { code: "unverified", label: "Needs verification", count: metrics.unverified },
    { code: "stale-source", label: `Source checked over ${report.staleAfterDays} days ago`, count: metrics.staleSources },
    { code: "missing-neighbourhood", label: "Missing neighbourhood", count: report.issueCounts["missing-neighbourhood"] ?? 0 },
    { code: "missing-hours", label: "Missing or broken hours", count: metrics.missingHours },
    { code: "missing-coordinates", label: "Missing map location", count: metrics.missingCoordinates },
    { code: "missing-source", label: "Missing official source", count: metrics.missingSources }
  ];
  const toFix = fixList.filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
  const allClear = fixList.filter((item) => item.count === 0);
  const largestCount = Math.max(1, ...toFix.map((item) => item.count));

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Venture admin</p>
          <h1>Data health</h1>
          <p className={styles.intro}>
            How ready Winnipeg listings are for the beta, and what to fix next.
          </p>
        </div>

        <div className={styles.headerActions}>
          <Link className={styles.primaryAction} href="/admin/data-health/review">
            Review &amp; publish
          </Link>
          <Link href="/admin/data-health/events">Events tidy-up</Link>
          <Link href="/admin/data-health/duplicates">Possible duplicates</Link>
        </div>
      </header>

      <nav className={styles.toolLinks} aria-label="Other admin tools">
        <span>Other tools</span>
        <Link href="/admin/submissions">Submissions</Link>
        <Link href="/admin/import">Import inventory</Link>
        <Link href="/admin/beta">Beta inbox</Link>
        <Link href="/admin/analytics">Analytics</Link>
        <a href="/api/admin/data-health" target="_blank" rel="noreferrer">
          JSON report ↗
        </a>
      </nav>

      <section className={styles.overview} aria-label="Listing health summary">
        <article className={styles.readiness}>
          <span className={styles.cardLabel}>Ready for outings</span>
          <p className={styles.readinessFigure}>
            <strong>{metrics.outingEligible}</strong>
            <span>of {publishedTotal} live listings</span>
          </p>
          <div
            className={styles.progress}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={readyShare}
            aria-label="Share of live listings ready for outings"
          >
            <div style={{ width: `${readyShare}%` }} />
          </div>
          <small>
            {readyShare}% are verified, have hours and sit on the map.{" "}
            {metrics.pitchReady} fully pitch ready (fresh source and neighbourhood too).
          </small>
        </article>

        <div className={styles.statGrid}>
          <article>
            <span className={styles.cardLabel}>Live on the site</span>
            <strong>{publishedTotal}</strong>
            <small>
              {plural(metrics.publishedPlaces, "place")} · {plural(metrics.publishedEvents, "event")}
              {" "}· {metrics.totalRecords} in total
            </small>
          </article>

          <Link
            href="?status=published&serious=1#repair-queue"
            className={metrics.publishedSerious > 0 ? styles.statWarning : undefined}
          >
            <span className={styles.cardLabel}>Live with serious problems</span>
            <strong>{metrics.publishedSerious}</strong>
            <small>
              Wrong or unusable for visitors.{" "}
              {metrics.publishedNeedsAttention - metrics.publishedSerious} more
              have smaller fixes →
            </small>
          </Link>

          <Link href="/admin/data-health/events">
            <span className={styles.cardLabel}>Upcoming events</span>
            <strong>{metrics.futureEvents}</strong>
            <small>
              {metrics.draftFutureEvents} waiting to publish · {metrics.expiredEvents} past
            </small>
          </Link>
        </div>
      </section>

      <section className={styles.fixPanel} aria-label="What to fix">
        <h2>What to fix</h2>
        {toFix.length === 0 ? (
          <p className={styles.allClear}>Nothing to fix. Every check passes.</p>
        ) : (
          <ul className={styles.fixList}>
            {toFix.map((item) => (
              <li key={item.code}>
                <Link
                  href={`?issue=${item.code}#repair-queue`}
                  aria-current={issue === item.code ? "true" : undefined}
                >
                  <strong>{item.count}</strong>
                  <span>{item.label}</span>
                  <span className={styles.fixBar} aria-hidden="true">
                    <span style={{ width: `${(item.count / largestCount) * 100}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {allClear.length > 0 ? (
          <p className={styles.allClear}>
            ✓ All clear: {allClear.map((item) => item.label.toLowerCase()).join(", ")}
          </p>
        ) : null}
      </section>

      <section id="repair-queue" className={styles.resultsHeader}>
        <div>
          <h2>Find a listing</h2>
          <p>
            {report.totalMatchingRecords === 1
              ? "1 listing"
              : `${report.totalMatchingRecords} listings`}
            {report.records.length < report.totalMatchingRecords
              ? ` (showing the first ${report.records.length})`
              : ""}
            {report.appliedFilter.search
              ? ", best name matches first."
              : ", most urgent first."}
          </p>
        </div>
        <time dateTime={report.generatedAt}>
          Checked {formatDate(report.generatedAt)}
        </time>
      </section>

      <FilterForm className={styles.filters}>
        <label className={styles.searchField}>
          <span className={styles.srOnly}>Search listings</span>
          <input
            type="search"
            name="search"
            defaultValue={report.appliedFilter.search}
            placeholder="Search name, address, neighbourhood, category or problem"
            autoComplete="off"
          />
        </label>

        <label>
          Type
          <select name="type" defaultValue={report.appliedFilter.entityType}>
            <option value="all">Places and events</option>
            <option value="place">Places</option>
            <option value="event">Events</option>
          </select>
        </label>

        <label>
          Status
          <select name="status" defaultValue={report.appliedFilter.status}>
            <option value="all">Any status</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="closed">Closed places</option>
            <option value="expired">Expired or past</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>

        <label>
          Problem
          <select name="issue" defaultValue={report.appliedFilter.issue}>
            <option value="all">Any problem</option>
            {DATA_HEALTH_ISSUES.filter(
              (currentIssue) => (report.issueCounts[currentIssue] ?? 0) > 0 || currentIssue === issue
            ).map((currentIssue) => (
              <option value={currentIssue} key={currentIssue}>
                {formatIssueLabel(currentIssue)} (
                {report.issueCounts[currentIssue] ?? 0})
              </option>
            ))}
          </select>
        </label>

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            name="serious"
            value="1"
            defaultChecked={serious}
          />
          Serious problems only
        </label>

        <div className={styles.filterActions}>
          <button type="submit">Search</button>
        </div>
      </FilterForm>

      {activeFilters.length > 0 ? (
        <div className={styles.activeFilters} aria-label="Active filters">
          {activeFilters.map((filter) => (
            <Link
              key={filter.key}
              href={withoutFilter(filter.key)}
              aria-label={`Remove filter: ${filter.label}`}
            >
              {filter.label} <span aria-hidden="true">×</span>
            </Link>
          ))}
          {activeFilters.length > 1 ? (
            <Link className={styles.clearAll} href="/admin/data-health#repair-queue">
              Clear all
            </Link>
          ) : null}
        </div>
      ) : null}

      {report.records.length === 0 ? (
        <section className={styles.emptyState}>
          <h2>No listings found.</h2>
          <p>
            Try fewer words, or remove a filter above.{" "}
            <Link href="/admin/data-health#repair-queue">Clear all filters</Link>
          </p>
        </section>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Listing</th>
                <th>State</th>
                <th>Readiness</th>
                <th>Issues</th>
                <th>Source checked</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {report.records.map((record) => (
                <tr key={record.key}>
                  <td data-label="Listing">
                    <Link
                      className={styles.recordName}
                      href={`/admin/listings/${record.entityType}/${record.id}?returnTo=${encodeURIComponent(returnTo)}`}
                    >
                      {record.name}
                    </Link>
                    <span>
                      {record.entityType === "place" ? "Place" : "Event"} ·{" "}
                      {record.category.replaceAll("_", " ")}
                    </span>
                    <small>
                      {[record.locationLabel, record.neighbourhood ?? "Neighbourhood missing"]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </td>
                  <td data-label="State">
                    <span className={styles.status}>{record.status}</span>
                    <small>{record.verificationStatus.replaceAll("_", " ")}</small>
                  </td>
                  <td data-label="Readiness">
                    <span
                      className={
                        record.pitchReady
                          ? styles.ready
                          : record.outingEligible
                            ? styles.eligible
                            : styles.notReady
                      }
                    >
                      {record.pitchReady
                        ? "Pitch ready"
                        : record.outingEligible
                          ? "Outing eligible"
                          : "Not eligible"}
                    </span>
                  </td>
                  <td data-label="Issues">
                    <div className={styles.issueList}>
                      {record.issues.length === 0 ? (
                        <span className={styles.noIssues}>No issues</span>
                      ) : (
                        record.issues.map((currentIssue) => (
                          <span
                            key={currentIssue.code}
                            className={styles[currentIssue.severity]}
                            title={currentIssue.code}
                          >
                            {currentIssue.label}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td data-label="Source checked">
                    <span>{formatDate(record.sourceCheckedAt)}</span>
                    {record.primarySourceUrl ? (
                      <a
                        href={record.primarySourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View source
                      </a>
                    ) : null}
                  </td>
                  <td data-label="Actions">
                    <div className={styles.rowActions}>
                      <Link
                        href={`/admin/listings/${record.entityType}/${record.id}?returnTo=${encodeURIComponent(returnTo)}`}
                      >
                        Repair
                      </Link>
                      {record.status === "published" ? (
                        <Link href={record.publicPath}>View</Link>
                      ) : null}
                      <HideListingButton
                        entityType={record.entityType}
                        id={record.id}
                        name={record.name}
                        hidden={record.status === "archived"}
                        returnTo={returnTo}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
